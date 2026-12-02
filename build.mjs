import { copyFile, mkdir } from "node:fs/promises";

const files = [
  "index.html", "styles.css", "app.js", "drive.js", "three.module.min.js",
  "drive-poster.webp", "drive-37.webp", "drive-55.webp", "three-LICENSE.txt"
];
await mkdir(new URL("./dist/", import.meta.url), { recursive: true });
await Promise.all(files.map(file => copyFile(new URL(file, import.meta.url), new URL("./dist/" + file, import.meta.url))));
