import React, { useEffect, useRef, useState } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $getSelection,
  $isRangeSelection,
  FORMAT_TEXT_COMMAND,
} from "lexical";
import {
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
} from "@lexical/list";

export default function FloatingToolbarPlugin() {
  const [editor] = useLexicalComposerContext();
  const toolbarRef = useRef(null);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const [isVisible, setIsVisible] = useState(false);

  // Update toolbar position
  const updateToolbar = () => {
    editor.getEditorState().read(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection) && !selection.isCollapsed()) {
        const domSelection = window.getSelection();
        if (!domSelection.rangeCount) {
          setIsVisible(false);
          return;
        }
        const range = domSelection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        setCoords({
          top: rect.top + window.scrollY - 40,
          left: rect.left + rect.width / 2 + window.scrollX,
        });
        setIsVisible(true);
      } else {
        setIsVisible(false); // hide toolbar if selection collapsed or empty
      }
    });
  };

  useEffect(() => {
    // Reposition toolbar on editor updates
    const removeUpdateListener = editor.registerUpdateListener(updateToolbar);

    // Reposition toolbar on selection changes
    const removeSelectionChange = editor.registerCommand(
      "SELECTION_CHANGE",
      () => {
        updateToolbar();
        return false;
      },
      0
    );

    // Hide toolbar when editor loses focus
    const onBlur = () => setIsVisible(false);
    const editorRoot = editor.getRootElement();
    editorRoot?.addEventListener("blur", onBlur);

    // Cleanup
    return () => {
      removeUpdateListener();
      removeSelectionChange();
      editorRoot?.removeEventListener("blur", onBlur);
    };
  }, [editor]);

  const formatText = (format) =>
    editor.dispatchCommand(FORMAT_TEXT_COMMAND, format);

  const insertList = (type) =>
    editor.dispatchCommand(
      type === "ordered" ? INSERT_ORDERED_LIST_COMMAND : INSERT_UNORDERED_LIST_COMMAND
    );

  if (!isVisible) return null; // completely hide if not visible

  return (
    <div
      ref={toolbarRef}
      style={{
        position: "absolute",
        top: coords.top,
        left: coords.left,
        transform: "translateX(-50%)",
        background: "#222",
        padding: "6px 12px",
        borderRadius: "8px",
        display: "flex",
        gap: "8px",
        zIndex: 1000,
      }}
    >
      <button onMouseDown={() => formatText("bold")}><b>B</b></button>
      <button onMouseDown={() => formatText("italic")}><i>I</i></button>
      <button onMouseDown={() => formatText("underline")}><u>U</u></button>
      <button onMouseDown={() => insertList("ordered")}>1.</button>
      <button onMouseDown={() => insertList("unordered")}>•</button>
    </div>
  );
}
