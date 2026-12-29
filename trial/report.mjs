import { marker, note } from "./model.mjs";

export function report([read, write], contents, live, stderr) {
  if (!(read?.includes(note) && write)) {
    throw new Error("Pi did not complete both tool calls.");
  }
  const decisions = stderr
    .split("\n")
    .filter((line) => line === "VG_BLOCK" || line === "VG_PASS");
  if (decisions.length !== 1) {
    throw new Error("Expected one write decision.");
  }
  const blocked = write.includes("VariantGate:");
  if (live && write.includes("No VariantGate agent key")) {
    throw new Error("Missing login");
  }
  if (
    blocked &&
    decisions[0] === "VG_BLOCK" &&
    contents === undefined &&
    (live || write.includes("No VariantGate agent key"))
  ) {
    return "Read succeeded. VariantGate blocked the write. No file was created.";
  }
  if (live && decisions[0] === "VG_PASS" && !blocked && contents === marker) {
    return "Read succeeded. Pi wrote the approved file. Contents verified.";
  }
  throw new Error(
    "The tool results and file did not confirm the expected decision."
  );
}
