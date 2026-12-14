import { defineConfig } from "vite";
export default defineConfig({
  build: {
    rolldownOptions: {
      input: {
        game: "index.html",
        studio: "studio.html",
        review: "review.html",
      },
    },
  },
});
