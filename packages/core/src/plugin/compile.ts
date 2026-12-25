import { type Node, parse } from "acorn";

// 手机上的 Hermes 引擎在运行时编译源码时，有两处与标准不同，插件要先改写才能正确运行：
//
// 1. 不支持 async function*，源码里只要出现一处就整个无法加载。改写成普通生成器：
//      async function* f() { yield await a() }
//      function f() { return __asyncGenerator(function* () { yield (yield __await(a())) }...) }
//
// 2. 循环里的 let、const 不会每次循环新建一份，闭包拿到的都是最后一次的值，而且不报错。
//    有闭包用到这些变量时，把循环体包成函数：
//      for (const x of list) { fns.push(() => x) }
//      for (const x of list) { const __c = ((x) => { fns.push(() => x) })(x); }
//    循环体里的 return、break、continue 变成函数的返回值 __c，回到外面再执行。

/** 改写规则有变化时加一，让已缓存的结果失效 */
export const COMPILER_VERSION = 1;

/** 内容不是插件时给用户看的提示，技术细节只写进 console */
export const NOT_A_PLUGIN = "这不是有效的插件文件";

/** 改写插件源码。大的插件在手机上要两三秒，结果应该缓存 */
export function compilePlugin(source: string) {
  let program: Node;
  try {
    program = parse(source, { ecmaVersion: "latest", allowReturnOutsideFunction: true });
  } catch (error) {
    console.warn("插件文件语法解析失败", error);
    throw new Error(NOT_A_PLUGIN, { cause: error });
  }
  const edits = new Edits(source);
  new Rewriter(source, edits).visit(program as AnyNode, { exits: [] });
  return edits.apply();
}

/** acorn 的节点类型分得很细，这里按需取字段 */
type AnyNode = Node & { [key: string]: any };

/** break、continue 的目标：循环、switch 或带标签的语句 */
interface Exit {
  kind: "loop" | "switch" | "label";
  labels: string[];
  /** 有值表示循环体被包成了函数，里面是要回到外面补做的跳转 */
  jumps?: Map<string, Jump>;
  /** 被包起来的循环体里有 return */
  returns?: boolean;
}

interface Jump {
  type: "break" | "continue";
  target: Exit;
}

interface Scope {
  /** 所在函数的类型 */
  async?: boolean;
  generator?: boolean;
  /** 所在函数内的跳转目标，从外到内 */
  exits: Exit[];
}

/** 所在的、循环体被包成了函数的最内层循环 */
const wrappedLoop = (exits: Exit[]) => exits.findLast((exit) => exit.jumps);

class Rewriter {
  private readonly source: string;
  private readonly edits: Edits;

  constructor(source: string, edits: Edits) {
    this.source = source;
    this.edits = edits;
  }

  visit(node: AnyNode, scope: Scope, labels: string[] = []): void {
    if (isFunction(node)) return this.visitFunction(node);
    if (isLoop(node)) return this.visitLoop(node, scope, labels);

    switch (node.type) {
      case "LabeledStatement": {
        const names = [...labels, node.label.name];
        // 循环的标签由循环自己处理
        if (isLoop(node.body) || node.body.type === "LabeledStatement") {
          return this.visit(node.body, scope, names);
        }
        return this.visit(node.body, enter(scope, { kind: "label", labels: names }));
      }
      case "SwitchStatement":
        return this.visitChildren(node, enter(scope, { kind: "switch", labels }));
      case "VariableDeclaration":
        if (node.kind === "var" && wrappedLoop(scope.exits)) return this.visitVar(node, scope);
        break;
      case "ReturnStatement":
        if (wrappedLoop(scope.exits)) return this.visitReturn(node, scope);
        break;
      case "BreakStatement":
      case "ContinueStatement":
        return this.visitJump(node, scope);
      case "AwaitExpression":
        if (scope.generator) return this.visitAwait(node, scope);
        break;
      case "YieldExpression":
        if (node.delegate && scope.async) throw unsupported("yield*");
        break;
      case "Property":
      case "MethodDefinition":
        // 方法的 async * 写在函数节点外面
        if (node.value?.async && node.value.generator) this.removeAsyncStar(node.start, "");
        break;
    }
    this.visitChildren(node, scope);
  }

  private visitChildren(node: AnyNode, scope: Scope) {
    for (const child of childrenOf(node)) this.visit(child, scope);
  }

  private visitFunction(node: AnyNode) {
    const { async, generator, body } = node;
    const rewrite = async && generator;
    if (rewrite) {
      if (this.source.startsWith("async", node.start)) {
        this.removeAsyncStar(node.start, "function ");
      }
      this.edits.open(body.start, "{return __asyncGenerator(function*()");
    }
    this.visitChildren(node, { async, generator, exits: [] });
    if (rewrite) this.edits.close(body.end, ".apply(this,arguments))}");
  }

  private removeAsyncStar(from: number, replacement: string) {
    const start = this.source.indexOf("async", from);
    this.edits.replace(start, this.source.indexOf("*", start) + 1, replacement);
  }

  /** async function* 里的 await */
  private visitAwait(node: AnyNode, scope: Scope) {
    this.edits.replace(node.start, node.start + "await".length, "(yield __await(");
    this.visitChildren(node, scope);
    this.edits.close(node.end, "))");
  }

  private visitLoop(node: AnyNode, scope: Scope, labels: string[]) {
    if (node.await && scope.generator) throw unsupported("for await");
    const { body } = node;
    const head: AnyNode | undefined = node.init ?? node.left;
    for (const child of childrenOf(node)) {
      if (child === body) continue;
      // 头部的 var 不是独立的语句，去掉关键字就行
      if (child === head && isVar(head) && wrappedLoop(scope.exits)) {
        this.edits.replace(head.start, head.start + "var".length, "");
        this.visitChildren(head, scope);
      } else {
        this.visit(child, scope);
      }
    }

    const loop: Exit = { kind: "loop", labels };
    const headNames =
      head?.type === "VariableDeclaration" && !isVar(head) ? declaredNames([head]) : [];
    if (isCaptured([...headNames, ...declaredNames(lexicalDeclarations(body))], body)) {
      this.wrapBody(node, headNames, loop, scope);
    } else {
      this.visit(body, enter(scope, loop));
    }
  }

  /** 把循环体包成函数，每次循环调用一次 */
  private wrapBody({ type, body }: AnyNode, headNames: string[], loop: Exit, scope: Scope) {
    const outer = wrappedLoop(scope.exits);
    const params = headNames.join();
    // var 属于整个函数，在最外层的循环里统一声明，循环体内的声明改成赋值
    const vars = outer ? [] : declaredNames(walk(body, isFunction).filter(isVar));
    // for (let i = 0; ...) 的 i 在循环体里改过的话，要带回给下一次循环
    const back = type === "ForStatement" && isAssigned(headNames, body);

    // 循环体里有 await、yield 时，包装函数也得能暂停
    const inside = walk(body, isFunction);
    const pauses = inside.some(
      (n) => n.type === "AwaitExpression" || n.type === "YieldExpression" || n.await === true,
    );
    let [before, after] = [`((${params})=>{`, `})(${params});`];
    if (pauses && scope.generator) {
      if (inside.some((n) => n.name === "arguments")) throw unsupported("生成器循环中的 arguments");
      before = `yield*(function*(${params}){`;
      after = `}).call(${["this", ...headNames].join()});`;
    } else if (pauses) {
      before = `await(async(${params})=>{`;
    }

    if (vars.length > 0) this.edits.open(body.start, `{var ${vars.join()};`);
    else this.edits.open(body.start, "{");
    if (back) this.edits.open(body.start, `let __b;const __c=${before}try{`);
    else this.edits.open(body.start, `const __c=${before}`);

    loop.jumps = new Map();
    this.visit(body, enter(scope, loop));

    if (back) this.edits.close(body.end, `}finally{__b=[${params}]}${after}[${params}]=__b;`);
    else this.edits.close(body.end, after);
    if (loop.returns) {
      if (outer) outer.returns = true;
      this.edits.close(body.end, `if(typeof __c==="object")return ${outer ? "__c" : "__c.r"};`);
    }
    for (const [code, jump] of loop.jumps) {
      const text = jump.target === loop ? "break;" : jumpText(jump, scope.exits);
      this.edits.close(body.end, `if(__c==="${code}")${text ?? `${code};`}`);
    }
    this.edits.close(body.end, "}");
  }

  /** var a = 1, b; 改成 (a = 1, b); */
  private visitVar(node: AnyNode, scope: Scope) {
    this.edits.replace(node.start, node.start + "var".length, "(");
    this.visitChildren(node, scope);
    this.edits.close(node.declarations.at(-1).end, ")");
  }

  /** return x; 改成 return {r:(x)}; */
  private visitReturn(node: AnyNode, scope: Scope) {
    wrappedLoop(scope.exits)!.returns = true;
    const start = node.start + "return".length;
    if (!node.argument) return this.edits.open(start, "{r:void 0}");
    this.edits.open(start, "{r:(");
    this.visitChildren(node, scope);
    this.edits.close(this.source[node.end - 1] === ";" ? node.end - 1 : node.end, ")}");
  }

  private visitJump(node: AnyNode, { exits }: Scope) {
    const type = node.type === "BreakStatement" ? "break" : "continue";
    const target = exits.findLast((exit) =>
      node.label
        ? exit.labels.includes(node.label.name)
        : exit.kind === "loop" || (type === "break" && exit.kind === "switch"),
    )!;
    const text = jumpText({ type, target }, exits);
    if (text) this.edits.replace(node.start, node.end, text);
  }
}

/** 跳转要穿过包装函数时，改成 return，由外面补做；不用穿过时返回 undefined */
function jumpText(jump: Jump, exits: Exit[]) {
  const { type, target } = jump;
  const loop = wrappedLoop(exits.slice(exits.indexOf(target)));
  if (!loop) return undefined;
  if (loop === target && type === "continue") return "return;";
  const code = loop === target ? type : `${type} ${target.labels[0]}`;
  loop.jumps!.set(code, jump);
  return `return"${code}";`;
}

const enter = (scope: Scope, exit: Exit): Scope => ({ ...scope, exits: [...scope.exits, exit] });

const unsupported = (syntax: string) => new Error(`插件用了还不支持的语法：${syntax}`);

const isLoop = ({ type }: AnyNode) => /^(For|While|DoWhile|ForOf|ForIn)Statement$/.test(type);
const isFunction = ({ type }: AnyNode) => type.includes("Function");
const isVar = ({ type, kind }: AnyNode) => type === "VariableDeclaration" && kind === "var";

const isNode = (value: any): value is AnyNode => typeof value?.type === "string";

function childrenOf(node: AnyNode): AnyNode[] {
  return Object.values(node).flat().filter(isNode);
}

/** 节点和它下面的所有节点。stop 返回 true 的节点不再往里走，也不包含在内 */
function walk(node: AnyNode, stop: (node: AnyNode) => boolean = () => false): AnyNode[] {
  if (stop(node)) return [];
  return [node, ...childrenOf(node).flatMap((child) => walk(child, stop))];
}

/** 循环体自己的 let、const、class、function 声明，不包括内层循环和内层函数里的 */
function lexicalDeclarations(body: AnyNode): AnyNode[] {
  return childrenOf(body).flatMap((node) => {
    if (node.type === "FunctionDeclaration" || node.type === "ClassDeclaration") return [node];
    if (isLoop(node) || isFunction(node)) return [];
    if (node.type === "VariableDeclaration" && !isVar(node)) return [node];
    return lexicalDeclarations(node);
  });
}

function declaredNames(declarations: AnyNode[]): string[] {
  return declarations.flatMap((node) =>
    node.type === "VariableDeclaration"
      ? node.declarations.flatMap((item: AnyNode) => patternNames(item.id))
      : [node.id.name],
  );
}

/** 解构模式里的变量名 */
function patternNames(pattern: AnyNode | null): string[] {
  switch (pattern?.type) {
    case "Identifier":
      return [pattern.name];
    case "ObjectPattern":
      return pattern.properties.flatMap((p: AnyNode) => patternNames(p.value ?? p));
    case "ArrayPattern":
      return pattern.elements.flatMap(patternNames);
    case "AssignmentPattern":
      return patternNames(pattern.left);
    case "RestElement":
      return patternNames(pattern.argument);
    default:
      return [];
  }
}

/** 只比较名字，不分析作用域。同名的会多包一层，不影响结果 */
function isCaptured(names: string[], body: AnyNode) {
  if (names.length === 0) return false;
  return walk(body)
    .filter((node) => isFunction(node) || node.type === "ClassBody")
    .some((closure) =>
      walk(closure).some((n) => n.type === "Identifier" && names.includes(n.name)),
    );
}

function isAssigned(names: string[], body: AnyNode) {
  return walk(body).some((node) => {
    const target = node.type === "UpdateExpression" ? node.argument : node.left;
    return patternNames(target ?? null).some((name) => names.includes(name));
  });
}

/** 收集对源码的修改，最后一次性应用 */
class Edits {
  private readonly source: string;
  private readonly at = new Map<number, { close: string; open: string; end?: number }>();

  constructor(source: string) {
    this.source = source;
  }

  private get(position: number) {
    let edit = this.at.get(position);
    if (!edit) this.at.set(position, (edit = { close: "", open: "" }));
    return edit;
  }

  /** 在节点开头插入。要在处理子节点之前调用，外层的才会排在前面 */
  open(position: number, text: string) {
    this.get(position).open += text;
  }

  /** 在节点结尾插入。要在处理子节点之后调用 */
  close(position: number, text: string) {
    this.get(position).close += text;
  }

  replace(start: number, end: number, text: string) {
    const edit = this.get(start);
    edit.open += text;
    edit.end = end;
  }

  apply() {
    let result = "";
    let position = 0;
    // 设备上的 Hermes 没有 toSorted
    // oxlint-disable-next-line unicorn/no-array-sort
    for (const [start, { close, open, end }] of [...this.at].sort(([a], [b]) => a - b)) {
      result += this.source.slice(position, start) + close + open;
      position = end ?? start;
    }
    return result + this.source.slice(position);
  }
}

class Await {
  readonly value: unknown;
  constructor(value: unknown) {
    this.value = value;
  }
}

type Step = "next" | "throw" | "return";

/** 执行改写后的生成器：遇到 __await 就等结果再继续，其余的值交给使用者 */
function asyncGenerator(generator: Generator<unknown, unknown, unknown>) {
  let queue: Promise<unknown> = Promise.resolve();

  async function advance(step: Step, value: unknown) {
    let result = generator[step](value);
    while (result.value instanceof Await) {
      let settled: { step: Step; value: unknown };
      try {
        // oxlint-disable-next-line no-await-in-loop
        settled = { step: "next", value: await result.value.value };
      } catch (error) {
        settled = { step: "throw", value: error };
      }
      result = generator[settled.step](settled.value);
    }
    return { value: await result.value, done: result.done };
  }

  /** 连续调用要排队，一次只推进一步 */
  const enqueue = (step: Step) => (value?: unknown) => {
    const result = queue.then(() => advance(step, value));
    queue = result.catch(() => {});
    return result;
  };

  return {
    next: enqueue("next"),
    throw: enqueue("throw"),
    return: enqueue("return"),
    [Symbol.asyncIterator]() {
      return this;
    },
  };
}

/** 改写后的源码要用到的函数 */
export const asyncGeneratorHelpers = {
  __asyncGenerator: asyncGenerator,
  __await: (value: unknown) => new Await(value),
};
