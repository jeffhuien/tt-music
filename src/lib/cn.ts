import { createCn } from "cn/config";

// 登记 global.css 里的自定义字号，否则 text-title 会被当成文字颜色，
// 和 text-primary 写在一起时被去掉。新增字号时同步加到这里。
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [{ text: ["title", "heading", "nav", "body", "sub", "label"] }],
    },
  },
});
