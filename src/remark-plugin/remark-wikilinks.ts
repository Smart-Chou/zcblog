import { visit } from "unist-util-visit";

const WIKILINK = /\[\[([^\]]+)\]\]/g;

function isEnFile(file: any): boolean {
    const p = String(file?.path || "");
    return /(^|\/)en\//.test(p) || /-en\.md$/.test(p);
}

function splitInner(inner: string) {
    const idx = inner.indexOf("|");
    const targetRaw = idx === -1 ? inner : inner.slice(0, idx);
    const aliasRaw = idx === -1 ? "" : inner.slice(idx + 1);
    const target = targetRaw
        .split("#")[0]
        .trim()
        .replace(/^\.?\//, "")
        .replace(/\.md$/, "");
    return { target, alias: aliasRaw.trim() };
}

/** 目标是否指向博客文章（vault 路径形态），返回 { url, slug } 或 null */
function articleLink(target: string): { url: string; slug: string } | null {
    const en = /^博客\/articles\/en\/(.+?)(?:-en)?$/.exec(target);
    if (en) return { url: `/en/article/${en[1].replace(/-en$/, "")}/`, slug: en[1] };
    const zh = /^博客\/articles\/(.+)$/.exec(target);
    if (zh) return { url: `/article/${zh[1]}/`, slug: zh[1] };
    return null;
}

export function remarkWikilinks() {
    return (tree: any, file: any) => {
        const isEn = isEnFile(file);

        // 1) 文本节点里的 [[target|alias]]
        visit(tree, "text", (node: any, index: number | undefined, parent: any) => {
            if (!parent || index === undefined) return;
            if (parent.type === "inlineCode" || parent.type === "code") return;
            if (parent.type === "link") return;
            if (typeof node.value !== "string" || !node.value.includes("[[")) return;

            const out: any[] = [];
            let last = 0;
            let m: RegExpExecArray | null;
            WIKILINK.lastIndex = 0;
            while ((m = WIKILINK.exec(node.value))) {
                if (m.index > last) {
                    out.push({ type: "text", value: node.value.slice(last, m.index) });
                }
                const { target, alias } = splitInner(m[1]);
                const label = alias || target;
                const link = articleLink(target);
                if (link) {
                    out.push({
                        type: "link",
                        url: link.url,
                        children: [{ type: "text", value: label }],
                    });
                } else {
                    out.push({ type: "text", value: label });
                }
                last = m.index + m[0].length;
            }
            if (last === 0) return;
            if (last < node.value.length) {
                out.push({ type: "text", value: node.value.slice(last) });
            }
            parent.children.splice(index, 1, ...out);
            return index + out.length;
        });

        // 2) 相对 .md 链接 → 站内文章 URL
        visit(tree, "link", (node: any) => {
            const url = String(node.url || "");
            if (!url || /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("/")) return;
            const m = /^(?:.*\/)?([^/]+?)\.md$/.exec(url);
            if (!m) return;
            const slug = m[1].replace(/-en$/, "");
            node.url = isEn ? `/en/article/${slug}/` : `/article/${slug}/`;
        });
    };
}
