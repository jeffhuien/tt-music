/** 选择文件并返回内容，取消时返回 undefined。手机端见 pick-plugin-file.native.ts */
export async function pickPluginFile() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".js";
  await new Promise((resolve) => {
    input.addEventListener("change", resolve);
    input.addEventListener("cancel", resolve);
    input.click();
  });
  return input.files?.[0]?.text();
}
