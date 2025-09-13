import React, { useEffect, useRef } from "react";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { $getRoot, $createParagraphNode, $createTextNode } from "lexical";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";

import FloatingToolbarPlugin from "./FloatingToolbarPlugin";
import "./Editor.css";

export default function Editor({ note, onChange }) {
  const saveTimer = useRef(null);
  const lastSavedBodyRef = useRef(
    typeof note?.body === "string" ? note?.body : JSON.stringify(note?.body || {})
  );
  const lastSavedPlainRef = useRef(note?.plain);
  const suppressNextChange = useRef(false);

  useEffect(() => {
    lastSavedBodyRef.current =
      typeof note?.body === "string" ? note?.body : JSON.stringify(note?.body || {});
    lastSavedPlainRef.current = note?.plain;
    suppressNextChange.current = true;
  }, [note?.id]);

  if (!note) {
    return (
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--text-secondary)",
          fontSize: "1rem",
        }}
      >
        Select or create a note to start editing
      </div>
    );
  }

  const initialConfig = {
    namespace: "MergeMammothEditor",
    theme: {
      paragraph: "editor-paragraph",
      text: {
        bold: "editor-bold",
        italic: "editor-italic",
        underline: "editor-underline",
      },
    },
    onError(error) {
      console.error("Lexical error:", error);
    },
  };

  const handleChange = (editorState) => {
    editorState.read(() => {
      const root = $getRoot();
      const plainText = root.getTextContent();
      const json = editorState.toJSON();
      const stringified = JSON.stringify(json); // ✅ always stringify

      if (suppressNextChange.current) {
        suppressNextChange.current = false;
        lastSavedBodyRef.current =
          typeof note?.body === "string" ? note?.body : JSON.stringify(note?.body || {});
        lastSavedPlainRef.current = note?.plain;
        return;
      }

      // Compare against last saved (stringified body + plain text)
      if (
        stringified === lastSavedBodyRef.current &&
        plainText === lastSavedPlainRef.current
      ) {
        return;
      }

      const updatedNote = {
        ...note,
        body: stringified, // ✅ always store as string
        plain: plainText,
      };

      lastSavedBodyRef.current = stringified;
      lastSavedPlainRef.current = plainText;

      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => onChange(updatedNote), 1500);
    });
  };

  return (
    <LexicalComposer initialConfig={initialConfig}>
      <div
        className="editor-wrapper"
        style={{ display: "flex", flexDirection: "column", gap: "12px", flex: 1 }}
      >
        <input
          type="text"
          value={note.title || ""}
          onChange={(e) => onChange({ ...note, title: e.target.value || "" })}
          placeholder="Title..."
          style={{
            fontSize: "1.2rem",
            fontWeight: "bold",
            border: "none",
            outline: "none",
            background: "transparent",
            color: "var(--text-primary)",
            padding: "4px 0",
          }}
        />

        <RichTextPlugin
          contentEditable={<ContentEditable className="editor-input" />}
          placeholder={<div className="editor-placeholder"></div>}
        />
        <OnChangePlugin onChange={handleChange} />
        <HistoryPlugin />
        <FloatingToolbarPlugin />

        <EditorContentUpdater note={note} />
      </div>
    </LexicalComposer>
  );
}

function EditorContentUpdater({ note }) {
  const [editor] = useLexicalComposerContext();
  const lastBodyRef = React.useRef();

  useEffect(() => {
    if (!note) return;
    if (note.body === lastBodyRef.current) return;

    editor.update(() => {
      try {
        if (note.body) {
          // ✅ Handle both string and object safely
          const parsed =
            typeof note.body === "string" ? JSON.parse(note.body) : note.body;

          const editorState = editor.parseEditorState(parsed);
          editor.setEditorState(editorState);
        } else {
          const root = $getRoot();
          root.clear();
          const paragraph = $createParagraphNode();
          paragraph.append($createTextNode(""));
          root.append(paragraph);
        }
      } catch (err) {
        console.error("❌ Failed to restore editor state:", err);
      }
    });

    lastBodyRef.current = note.body;
  }, [note, editor]);

  return null;
}
