"use client";

import dynamic from "next/dynamic";

const WhiteboardEditor = dynamic(() => import("./WhiteboardEditor"), {
  ssr: false,
  loading: () => <main className="grid min-h-svh place-items-center font-sans" role="status">Carregando a Whiteboard…</main>,
});

export default WhiteboardEditor;
