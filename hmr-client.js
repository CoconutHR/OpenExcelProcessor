if (import.meta.hot) {
  import.meta.hot.on("vite:error", (error) => {
    console.log("hmr-error", error);
  });
  import.meta.hot.on("vite:afterUpdate", (update) => {
    console.log("hmr-update-complete", update);
  });
}
