export function createNoneProvider() {
  return {
    name: "none",
    async complete() {
      const err = new Error("LLM provider is disabled (LLM_PROVIDER=none)");
      err.code = "LLM_DISABLED";
      throw err;
    },
  };
}
