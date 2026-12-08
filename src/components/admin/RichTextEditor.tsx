"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
} from "lucide-react";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export function RichTextEditor({ value, onChange, placeholder }: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [sourceMode, setSourceMode] = useState(false);

  useEffect(() => {
    if (!sourceMode && editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || "";
    }
  }, [value, sourceMode]);

  function exec(cmd: string, arg?: string) {
    editorRef.current?.focus();
    document.execCommand(cmd, false, arg);
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  }

  function insertLink() {
    const url = window.prompt("Enter full URL (https://...):");
    if (url) exec("createLink", url);
  }

  function insertImage() {
    const url = window.prompt("Enter authorized image URL (/uploads/... or https://...):");
    if (url) exec("insertImage", url);
  }

  return (
    <div className="border border-[#D4D4D4] rounded bg-white overflow-hidden">
      <div className="flex flex-wrap items-center gap-1 p-2 bg-[#F7F7F7] border-b border-[#E5E5E5]">
        <button type="button" onClick={() => exec("formatBlock", "P")} className="px-2 py-1 text-xs font-bold hover:bg-white rounded border border-transparent hover:border-[#D4D4D4]" title="Paragraph">
          P
        </button>
        <button type="button" onClick={() => exec("formatBlock", "H2")} className="p-1.5 hover:bg-white rounded" title="Heading 2">
          <Heading2 className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => exec("formatBlock", "H3")} className="p-1.5 hover:bg-white rounded" title="Heading 3">
          <Heading3 className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => exec("bold")} className="p-1.5 hover:bg-white rounded" title="Bold">
          <Bold className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => exec("italic")} className="p-1.5 hover:bg-white rounded" title="Italic">
          <Italic className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => exec("insertUnorderedList")} className="p-1.5 hover:bg-white rounded" title="Bullet List">
          <List className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => exec("insertOrderedList")} className="p-1.5 hover:bg-white rounded" title="Numbered List">
          <ListOrdered className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => exec("formatBlock", "BLOCKQUOTE")} className="p-1.5 hover:bg-white rounded" title="Blockquote">
          <Quote className="w-4 h-4" />
        </button>
        <button type="button" onClick={insertLink} className="p-1.5 hover:bg-white rounded" title="Insert Hyperlink">
          <Link2 className="w-4 h-4" />
        </button>
        <button type="button" onClick={insertImage} className="p-1.5 hover:bg-white rounded" title="Insert Image">
          <ImagePlus className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setSourceMode(!sourceMode)}
          className={`ml-auto inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded border ${
            sourceMode ? "bg-[#080808] text-white border-[#080808]" : "bg-white border-[#D4D4D4]"
          }`}
        >
          <Code className="w-3.5 h-3.5" />
          HTML
        </button>
      </div>

      {sourceMode ? (
        <textarea
          rows={12}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full p-3 font-mono text-xs outline-none"
        />
      ) : (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={(e) => onChange((e.currentTarget as HTMLDivElement).innerHTML)}
          data-placeholder={placeholder}
          className="min-h-[260px] p-4 outline-none nl-prose text-sm"
        />
      )}
    </div>
  );
}
