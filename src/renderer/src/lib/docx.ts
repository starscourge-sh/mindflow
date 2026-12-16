import type { JSONContent } from "@tiptap/core"
import { strToU8, zipSync } from "fflate"

import { entry, inText, note, STYLES, type Cited, type CiteMode, type CiteStyle, type Run } from "../../../main/cite-style"
import { personKey } from "../../../main/names"
import { withMarginNotes } from "../../../main/blocks"

/**
 * A note as a Word document (.docx), written here from its words: headings as Word's own Heading styles, lists,
 * quotes, bold, italics and links; citations in the chosen style, as Word's own footnotes or endnotes when those are
 * chosen (a number Word keeps in order as you edit), and the works cited at the end under the style's heading. The
 * note's own footnotes go in as Word footnotes too. Pictures and drawings are left out, said by a line where they were.
 */

const esc = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
type Marks = { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; code?: boolean; link?: string }

const runXml = (text: string, marks: Marks = {}): string => {
  const props = [marks.bold && "<w:b/>", marks.italic && "<w:i/>", (marks.underline || marks.link) && '<w:u w:val="single"/>', marks.strike && "<w:strike/>",
    marks.code && '<w:rFonts w:ascii="Menlo" w:hAnsi="Menlo"/>', marks.link && '<w:color w:val="1F5FAD"/>'].filter(Boolean).join("")
  return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`
}
const runsXml = (runs: Run[]): string => runs.map((run) => runXml(run.text, { italic: run.italic })).join("")
const para = (inner: string, style?: string, extra = ""): string => `<w:p>${style || extra ? `<w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ""}${extra}</w:pPr>` : ""}${inner}</w:p>`

export function noteToDocx(doc: JSONContent, title: string, style: CiteStyle, mode: CiteMode): Uint8Array {
  const links: string[] = []
  const footnotes: string[] = []
  const endnotes: string[] = []
  const cited = new Map<string, Cited>()
  // The note's own footnotes, by their id, for the marks in its words to carry.
  const own = new Map<string, JSONContent>()
  const gather = (node: JSONContent): void => {
    if (node.type === "footnote" && node.attrs?.id) own.set(String(node.attrs.id), node)
    node.content?.forEach(gather)
  }
  gather(doc)
  // Margin notes: each held at the end of the line it stands beside (main/blocks.ts), to go in as Word's own
  // footnote on that line. Word has no margin to write in, and left out, the notes were simply gone (16 Dec).
  const margins: string[] = []
  const noted = withMarginNotes(doc as Parameters<typeof withMarginNotes>[0], (text) => `\uE000${margins.push(text) - 1}\uE001`) as JSONContent

  const inline = (nodes: JSONContent[] | undefined): string => (nodes ?? []).map((node) => {
    if (node.type === "text") {
      const held = /^\uE000(\d+)\uE001$/.exec(node.text ?? "")
      if (held) {
        footnotes.push(para(`${refMark("footnote", footnotes.length + 1, true)}${runXml(" ")}${runXml((margins[Number(held[1])] ?? "").replace(/\s*\n\s*/g, " "))}`, "FootnoteText"))
        return refMark("footnote", footnotes.length, false)
      }
      const marks: Marks = {}
      for (const mark of node.marks ?? []) {
        if (mark.type === "bold") marks.bold = true
        else if (mark.type === "italic") marks.italic = true
        else if (mark.type === "underline") marks.underline = true
        else if (mark.type === "strike") marks.strike = true
        else if (mark.type === "code") marks.code = true
        else if (mark.type === "link" && mark.attrs?.href) marks.link = String(mark.attrs.href)
      }
      if (!marks.link) return runXml(node.text ?? "", marks)
      links.push(marks.link)
      return `<w:hyperlink r:id="rLink${links.length}">${runXml(node.text ?? "", marks)}</w:hyperlink>`
    }
    if (node.type === "hardBreak") return "<w:r><w:br/></w:r>"
    if (node.type === "citation") {
      const attrs = (node.attrs ?? {}) as Cited & { pending?: string }
      if (!attrs.work) return runXml(attrs.pending ? `(${attrs.pending})` : "")
      if (!cited.has(personKey(attrs.work))) cited.set(personKey(attrs.work), attrs)
      if (mode === "in-text") return runXml(inText(attrs, style))
      const list = mode === "footnote" ? footnotes : endnotes
      list.push(para(`${refMark(mode, list.length + 1, true)}${runXml(" ")}${runsXml(note(attrs, style))}`, mode === "footnote" ? "FootnoteText" : "EndnoteText"))
      return refMark(mode, list.length, false)
    }
    if (node.type === "footnoteReference") {
      const body = own.get(String(node.attrs?.id ?? ""))
      footnotes.push(para(`${refMark("footnote", footnotes.length + 1, true)}${runXml(" ")}${(body?.content ?? []).map((one) => inline(one.content)).join(runXml(" "))}`, "FootnoteText"))
      return refMark("footnote", footnotes.length, false)
    }
    if (node.content) return inline(node.content)
    return node.text ? runXml(node.text) : ""
  }).join("")

  const blocks = (nodes: JSONContent[] | undefined, depth = 0, listMark?: (at: number) => string): string => (nodes ?? []).map((node, at) => {
    switch (node.type) {
      case "paragraph": return para(inline(node.content))
      case "heading": return para(inline(node.content), `Heading${Math.min(3, Number(node.attrs?.level) || 1)}`)
      case "blockquote": return blocks(node.content).replace(/<w:p>(<w:pPr>)?/g, (_, had) => `<w:p><w:pPr><w:pStyle w:val="Quote"/>${had ? "" : "</w:pPr>"}`)
      case "codeBlock": return para(runXml((node.content ?? []).map((one) => one.text ?? "").join(""), { code: true }))
      case "horizontalRule": return para("", undefined, '<w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="BBBBBB"/></w:pBdr>')
      case "bulletList": case "taskList": return blocks(node.content, depth + 1, () => (node.type === "taskList" ? "☐ " : "• "))
      case "orderedList": return blocks(node.content, depth + 1, (index) => `${index + Number(node.attrs?.start ?? 1)}. `)
      case "listItem": case "taskItem": {
        const [first, ...rest] = node.content ?? []
        const mark = node.type === "taskItem" && node.attrs?.checked ? "☑ " : listMark?.(at) ?? "• "
        return para(runXml(mark) + inline(first?.content), undefined, `<w:ind w:left="${360 * depth}" w:hanging="260"/>`) + blocks(rest, depth)
      }
      case "image": case "imageBlock": case "drawing": case "graph": return para(runXml("[A picture in the note is not in this copy]", { italic: true }))
      case "footnotes": return ""
      default: return node.content ? blocks(node.content, depth, listMark) : ""
    }
  }).join("")

  const body = para(runXml(title), "Title") + blocks(noted.content)
  const named = STYLES.find((one) => one.id === style) ?? STYLES[0]
  const works = [...cited.values()].sort((a, b) => entry(a, style).map((run) => run.text).join("").localeCompare(entry(b, style).map((run) => run.text).join("")))
  const list = works.length ? para(runXml(named.list), "Heading1") + works.map((one) => para(runsXml(entry(one, style)), "Bibliography")).join("") : ""

  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
  const separators = (tag: "footnote" | "endnote"): string =>
    `<w:${tag} w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:${tag}><w:${tag} w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:${tag}>`
  const notesXml = (tag: "footnote" | "endnote", all: string[]): string =>
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:${tag}s ${W}>${separators(tag)}${all.map((one, index) => `<w:${tag} w:id="${index + 1}">${one}</w:${tag}>`).join("")}</w:${tag}s>`
  const style_ = (id: string, name: string, props: string, run = "", based = "Normal"): string =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="${based}"/><w:qFormat/><w:pPr>${props}</w:pPr><w:rPr>${run}</w:rPr></w:style>`
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}>
    <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
    <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
    ${style_("Title", "Title", '<w:spacing w:after="240"/>', '<w:b/><w:sz w:val="36"/>')}
    ${style_("Heading1", "heading 1", '<w:keepNext/><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/>', '<w:b/><w:sz w:val="30"/>')}
    ${style_("Heading2", "heading 2", '<w:keepNext/><w:spacing w:before="280" w:after="100"/><w:outlineLvl w:val="1"/>', '<w:b/><w:sz w:val="26"/>')}
    ${style_("Heading3", "heading 3", '<w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="2"/>', '<w:b/><w:i/><w:sz w:val="24"/>')}
    ${style_("Quote", "Quote", '<w:ind w:left="720" w:right="720"/>', "<w:i/>")}
    ${style_("Bibliography", "Bibliography", '<w:ind w:left="720" w:hanging="720"/>')}
    ${style_("FootnoteText", "footnote text", '<w:spacing w:after="0" w:line="240" w:lineRule="auto"/>', '<w:sz w:val="20"/>')}
    ${style_("EndnoteText", "endnote text", '<w:spacing w:after="0" w:line="240" w:lineRule="auto"/>', '<w:sz w:val="20"/>')}
    <w:style w:type="character" w:styleId="FootnoteReference"><w:name w:val="footnote reference"/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style>
    <w:style w:type="character" w:styleId="EndnoteReference"><w:name w:val="endnote reference"/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style>
  </w:styles>`
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
      <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
      <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
      <Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/>
      <Override PartName="/word/endnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml"/>
      <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
      <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`),
    "docProps/core.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(title)}</dc:title><dc:creator>Haligtree</dc:creator></cp:coreProperties>`),
    "word/_rels/document.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
      <Relationship Id="rSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
      <Relationship Id="rFootnotes" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/>
      <Relationship Id="rEndnotes" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/endnotes" Target="endnotes.xml"/>
      ${links.map((href, index) => `<Relationship Id="rLink${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(href)}" TargetMode="External"/>`).join("")}</Relationships>`),
    "word/settings.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ${W}><w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr><w:endnotePr><w:endnote w:id="-1"/><w:endnote w:id="0"/></w:endnotePr></w:settings>`),
    "word/styles.xml": strToU8(styles),
    "word/footnotes.xml": strToU8(notesXml("footnote", footnotes)),
    "word/endnotes.xml": strToU8(notesXml("endnote", endnotes)),
    "word/document.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}${list}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`)
  }
  return zipSync(files)
}

/** A footnote's or endnote's number: in the words (a reference) or at the start of the note itself. */
function refMark(mode: "footnote" | "endnote", id: number, inNote: boolean): string {
  const Tag = mode === "footnote" ? "Footnote" : "Endnote"
  return `<w:r><w:rPr><w:rStyle w:val="${Tag}Reference"/></w:rPr>${inNote ? `<w:${mode}Ref/>` : `<w:${mode}Reference w:id="${id}"/>`}</w:r>`
}
