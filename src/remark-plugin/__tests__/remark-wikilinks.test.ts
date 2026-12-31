import { describe, it, expect } from "vitest";
import { remarkWikilinks } from "../remark-wikilinks.ts";

function run(text: string, path = "src/content/article/foo.md") {
    const tree: any = { type: "root", children: [{ type: "text", value: text }] };
    remarkWikilinks()(tree, { path });
    return { children: [{ type: "root", children: tree.children }] };
}

function flat(node: any): string {
    if (node.type === "text") return node.value;
    if (node.type === "link") return `[${(node.children || []).map(flat).join("")}](${node.url})`;
    return (node.children || []).map(flat).join("");
}

describe("remarkWikilinks", () => {
    it("持有概念的 wikilink 退化成纯文本", () => {
        const t = run("参见 [[Astro|Astro]] 与 [[批次开发]]");
        expect(flat(t.children[0])).toBe("参见 Astro 与 批次开发");
    });

    it("文章路径 wikilink 转站内链接", () => {
        const t = run("先看 [[博客/articles/piclist-r2-sink-setup|PicList 教程]]");
        expect(flat(t.children[0])).toBe("先看 [PicList 教程](/article/piclist-r2-sink-setup/)");
    });

    it("英文文章内的中文文章 wikilink 仍指向中文 URL", () => {
        const t = run(
            "See [[博客/articles/piclist-r2-sink-setup|guide]]",
            "src/content/article/en/foo-en.md",
        );
        expect(flat(t.children[0])).toBe("See [guide](/article/piclist-r2-sink-setup/)");
    });

    it("相对 .md 链接改写成 /article/ 或 /en/article/", () => {
        const zh: any = {
            type: "root",
            children: [
                {
                    type: "link",
                    url: "handsome-beautify-record.md",
                    children: [{ type: "text", value: "记录" }],
                },
            ],
        };
        remarkWikilinks()(zh, { path: "src/content/article/blog-as-a-product.md" });
        expect(zh.children[0].url).toBe("/article/handsome-beautify-record/");

        const en: any = {
            type: "root",
            children: [
                {
                    type: "link",
                    url: "../blog-seo-practice.md",
                    children: [{ type: "text", value: "log" }],
                },
            ],
        };
        remarkWikilinks()(en, { path: "src/content/article/en/blog-as-a-product-en.md" });
        expect(en.children[0].url).toBe("/en/article/blog-seo-practice/");
    });

    it("外链与站内绝对链接不动", () => {
        const t: any = {
            type: "root",
            children: [
                { type: "link", url: "https://example.com/a.md", children: [] },
                { type: "link", url: "/article/x/", children: [] },
            ],
        };
        remarkWikilinks()(t, { path: "src/content/article/foo.md" });
        expect(t.children[0].url).toBe("https://example.com/a.md");
        expect(t.children[1].url).toBe("/article/x/");
    });

    it("行内代码里的 [[…]] 不动", () => {
        const tree: any = {
            type: "root",
            children: [
                {
                    type: "paragraph",
                    children: [{ type: "inlineCode", value: "[[概念名]]" }],
                },
            ],
        };
        remarkWikilinks()(tree, { path: "src/content/article/foo.md" });
        expect(tree.children[0].children[0].value).toBe("[[概念名]]");
    });

    it("多个 wikilink 混排文本", () => {
        const t = run("A [[X|甲]] B [[Y]] C");
        expect(flat(t.children[0])).toBe("A 甲 B Y C");
    });
});
