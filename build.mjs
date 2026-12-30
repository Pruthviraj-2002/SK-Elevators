import { copyFile, mkdir } from "node:fs/promises";

const files = [
  "index.html", "styles.css", "app.js", "drive.js", "drive-housing.js", "three.module.min.js",
  "drive-poster.webp", "drive-37.webp", "drive-55.webp", "ck-elevators-logo.png", "favicon.png", "og-image.png", "robots.txt", "sitemap.xml", "three-LICENSE.txt",
  "studio/front.webp", "studio/side.webp", "studio/rear.webp", "studio/vents.webp"
];
await mkdir(new URL("./dist/studio/", import.meta.url), { recursive: true });
await Promise.all(files.map(file => copyFile(new URL(file, import.meta.url), new URL("./dist/" + file, import.meta.url))));
