import variantgate from "../extensions/variantgate.js";

// Distinguish an approved write from Pi writing because no handler loaded.
export default function observe(pi) {
  variantgate({
    on(name, handle) {
      pi.on(name, async (event, context) => {
        const result = await handle(event, context);
        if (event.toolName === "write") {
          process.stderr.write(result?.block ? "VG_BLOCK\n" : "VG_PASS\n");
        }
        return result;
      });
    },
  });
}
