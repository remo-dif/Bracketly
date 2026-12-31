const fetchWithNetwork = globalThis.fetch;

// The production adapter still builds the real batch. Only its destination changes in Playwright.
globalThis.fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url === "https://eu.i.posthog.com/batch/" || url === "https://us.i.posthog.com/batch/") {
    return fetchWithNetwork("http://127.0.0.1:3101/posthog/batch", init);
  }
  return fetchWithNetwork(input, init);
};
