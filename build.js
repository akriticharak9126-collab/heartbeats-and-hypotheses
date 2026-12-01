
const fs = require("fs");
const path = require("path");
const matter = require("gray-matter");
const { marked } = require("marked");

const root = process.cwd();
const articlesDir = path.join(root, "articles");
const homepagePath = path.join(root, "index.html");

const siteUrl = "https://heartbeats-and-hypotheses-trfy.vercel.app";

const DEFAULT_AUTHOR = "Akriti Charak";

const AUTHOR_BIO =
  "Hi, I'm Akriti. I write Heartbeats & Hypotheses to explore science, literature, philosophy, nature and the little things that make us human. I'm interested in the questions that live between disciplines — from the workings of the brain to the stories we tell ourselves.";

// =====================================
// THE THREE WORLDS
// =====================================

const WORLDS = {
  "The In-Between": {
    slug: "the-in-between",
    className: "in-between",
    eyebrow: "LIFE, THOUGHTS & EVERYTHING BETWEEN",
    title: "The In-Between",
    subtitle:
      "For the thoughts that don't fit neatly into a category. Little observations, big feelings, college stories, opinions and the ordinary moments worth writing about.",
    note: "A little bit of life, as it happens.",
    intro: "Some thoughts deserve a place to land."
  },

  "The Literary Room": {
    slug: "the-literary-room",
    className: "literary-room",
    eyebrow: "BOOKS, WORDS & WANDERING THOUGHTS",
    title: "The Literary Room",
    subtitle:
      "A room for books, poetry, philosophy, Indian literature and the ideas that stay with us long after the last page.",
    note: "Come in. There's always another page.",
    intro: "For the stories that become part of us."
  },

  "The Scientific Mind": {
    slug: "the-scientific-mind",
    className: "scientific-mind",
    eyebrow: "SCIENCE, NATURE & THE QUESTIONS THAT MATTER",
    title: "The Scientific Mind",
    subtitle:
      "Exploring biology, neuroscience, zoology, evolution, wildlife and research — one question, discovery and unexpected connection at a time.",
    note: "Stay curious. Follow the evidence.",
    intro: "The world is stranger and more wonderful than we think."
  }
};

// Legacy categories are mapped into the three worlds.
// No fourth "Journal" category will be created.

const CATEGORY_ALIASES = {
  "the in-between": "The In-Between",
  "in-between": "The In-Between",
  "in between": "The In-Between",
  "personal": "The In-Between",
  "personal essays": "The In-Between",
  "essay": "The In-Between",
  "essays": "The In-Between",
  "college": "The In-Between",
  "college life": "The In-Between",
  "life": "The In-Between",
  "opinions": "The In-Between",
  "opinion": "The In-Between",
  "everyday life": "The In-Between",

  "the literary room": "The Literary Room",
  "literary room": "The Literary Room",
  "literature": "The Literary Room",
  "books": "The Literary Room",
  "book": "The Literary Room",
  "reading": "The Literary Room",
  "poetry": "The Literary Room",
  "philosophy": "The Literary Room",
  "indian literature": "The Literary Room",

  "the scientific mind": "The Scientific Mind",
  "scientific mind": "The Scientific Mind",
  "science": "The Scientific Mind",
  "general science": "The Scientific Mind",
  "biology": "The Scientific Mind",
  "zoology": "The Scientific Mind",
  "ecology": "The Scientific Mind",
  "marine biology": "The Scientific Mind",
  "neuroscience": "The Scientific Mind",
  "genetics": "The Scientific Mind",
  "wildlife": "The Scientific Mind",
  "evolution": "The Scientific Mind",
  "research": "The Scientific Mind"
};

function normalizeCategory(category) {
  const key = String(category || "")
    .trim()
    .toLowerCase();

  return CATEGORY_ALIASES[key] || "The Scientific Mind";
}

function getWorld(category) {
  return WORLDS[normalizeCategory(category)];
}

// =====================================
// HELPERS
// =====================================

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function escapeXML(value = "") {
  return String(value).replace(/[<>&'"]/g, char => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;"
  })[char]);
}

function safeUrl(value = "") {
  const url = String(value).trim();

  if (/^(https?:\/\/|\/|\.\/|\.\.\/|#)/i.test(url)) {
    return escapeHTML(url);
  }

  return "#";
}

function formatDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  });
}

function getReadingTime(content = "") {
  const plainText = String(content)
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[.*?\]\(.*?\)/g, " ")
    .replace(/\[([^\]]+)\]\(.*?\)/g, "$1")
    .replace(/[#>*_`~\-]/g, " ")
    .trim();

  const words = plainText
    .split(/\s+/)
    .filter(Boolean).length;

  return Math.max(1, Math.ceil(words / 200));
}

function getArticleImage(image) {
  if (!image) return "";

  const value = String(image).trim();

  if (/^(https?:\/\/|\/)/i.test(value)) {
    return escapeHTML(value);
  }

  return escapeHTML("/" + value.replace(/^\.?\//, ""));
}

function getArticleUrl(article) {
  return `/articles/${encodeURIComponent(article.slug)}/`;
}

function getWorldUrl(article) {
  return `/${getWorld(article.category).slug}/`;
}

function renderReferences(references) {
  if (!Array.isArray(references) || !references.length) {
    return "";
  }

  const items = references.map(reference => {
    if (typeof reference === "string") {
      return `<li>${escapeHTML(reference)}</li>`;
    }

    if (reference && typeof reference === "object") {
      const title = escapeHTML(
        reference.title || reference.name || "Source"
      );

      const url = reference.url
        ? safeUrl(reference.url)
        : "";

      return `<li>
        ${url !== "#"
          ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${title}</a>`
          : title}
        ${reference.note
          ? ` — ${escapeHTML(reference.note)}`
          : ""}
      </li>`;
    }

    return "";
  }).join("\n");

  return `
    <details class="article-sources">
      <summary>Sources & Further Reading</summary>
      <ul>${items}</ul>
    </details>
  `;
}

// Replaces the contents of an element by ID while accounting
// for nested divs inside that element.

function replaceDivContentsById(html, id, newContents) {
  const openingPattern = new RegExp(
    `<div\\b[^>]*\\bid=["']${id}["'][^>]*>`,
    "i"
  );

  const match = openingPattern.exec(html);

  if (!match) return null;

  const start = match.index;
  const contentStart = start + match[0].length;

  const divPattern = /<\/?div\b[^>]*>/gi;
  divPattern.lastIndex = contentStart;

  let depth = 1;
  let token;

  while ((token = divPattern.exec(html)) !== null) {
    if (/^<div\b/i.test(token[0])) {
      depth++;
    } else {
      depth--;
    }

    if (depth === 0) {
      return (
        html.slice(0, contentStart) +
        newContents +
        html.slice(token.index)
      );
    }
  }

  return null;
}

// =====================================
// CREATE ARTICLES DIRECTORY
// =====================================

if (!fs.existsSync(articlesDir)) {
  fs.mkdirSync(articlesDir, { recursive: true });
  console.log("Created articles folder.");
}

// =====================================
// READ MARKDOWN ARTICLES
// =====================================

const files = fs.readdirSync(articlesDir)
  .filter(file => file.endsWith(".md"));

const articles = files.map(file => {
  const raw = fs.readFileSync(
    path.join(articlesDir, file),
    "utf8"
  );

  const parsed = matter(raw);
  const data = parsed.data;

  const slug = path.basename(file, ".md");
  const body = data.body || parsed.content;

  const category = normalizeCategory(data.category);

  return {
    ...data,
    slug,
    body,
    title: data.title || slug,
    author: data.author || DEFAULT_AUTHOR,
    category,
    description: data.description || data.subtitle || "",
    readingTime: getReadingTime(body)
  };
}).sort((a, b) =>
  new Date(b.date || 0) - new Date(a.date || 0)
);

console.log(`Found ${articles.length} article(s).`);

// =====================================
// ARTICLE CARD GENERATOR
// =====================================

function createArticleCard(article, variant = "archive") {
  const world = getWorld(article.category);

  const image = article.image
    ? `<img
        class="article-card-image"
        src="${getArticleImage(article.image)}"
        alt="${escapeHTML(article.title)}"
        loading="lazy"
      >`
    : `<div class="article-card-placeholder">
        <span>${escapeHTML(world.title)}</span>
      </div>`;

  const date = formatDate(article.date);

  return `
    <article class="journal-card world-article-card">

      <a
        class="journal-card-image-link"
        href="${getArticleUrl(article)}"
        aria-label="Read ${escapeHTML(article.title)}"
      >
        ${image}
      </a>

      <div class="journal-card-content">

        <div class="journal-card-meta">
          <span class="journal-card-category">
            ${escapeHTML(world.title)}
          </span>

          ${date
            ? `<span class="journal-card-date">${escapeHTML(date)}</span>`
            : ""}
        </div>

        <h3>
          <a href="${getArticleUrl(article)}">
            ${escapeHTML(article.title)}
          </a>
        </h3>

        ${article.description
          ? `<p>${escapeHTML(article.description)}</p>`
          : ""}

        <div class="journal-card-bottom">
          <span>${article.readingTime} min read</span>

          <a href="${getArticleUrl(article)}">
            Read the story →
          </a>
        </div>

      </div>

    </article>
  `;
}

// =====================================
// GENERATE HOMEPAGE JOURNAL ARCHIVE
// =====================================

const cards = articles.length
  ? articles.map(article =>
      createArticleCard(article, "archive")
    ).join("\n")
  : `<p class="empty-journal">
      New stories are on their way. Stay curious.
    </p>`;

// =====================================
// UPDATE HOMEPAGE
// =====================================

if (!fs.existsSync(homepagePath)) {
  throw new Error("Could not find index.html in the project root.");
}

let homepage = fs.readFileSync(homepagePath, "utf8");

const updatedHomepage = replaceDivContentsById(
  homepage,
  "article-list",
  cards
);

if (updatedHomepage !== null) {
  homepage = updatedHomepage;

  fs.writeFileSync(homepagePath, homepage, "utf8");

  console.log("Homepage journal archive updated.");
} else {
  console.warn(
    "Could not find #article-list in index.html. Homepage left unchanged."
  );
}

// =====================================
// GENERATE THE THREE WORLD PAGES
// =====================================

function createWorldNavigation(currentWorld) {
  return Object.entries(WORLDS).map(([name, world]) => {
    const active = name === currentWorld
      ? " world-nav-link-active"
      : "";

    return `
      <a
        class="world-nav-link${active}"
        href="/${world.slug}/"
        ${name === currentWorld ? 'aria-current="page"' : ""}
      >
        ${escapeHTML(name)}
      </a>
    `;
  }).join("\n");
}

function createWorldPage(worldName, world) {
  const worldArticles = articles.filter(
    article => article.category === worldName
  );

  const worldCards = worldArticles.length
    ? worldArticles.map(article =>
        createArticleCard(article, "world")
      ).join("\n")
    : `
      <div class="world-empty-state">
        <span class="world-empty-decoration">✳</span>
        <h2>Something is taking shape here.</h2>
        <p>
          There aren't any stories in this room just yet.
          Check back soon — new thoughts are on their way.
        </p>
        <a href="/">Return to the homepage →</a>
      </div>
    `;

  const pageTitle = escapeHTML(world.title);
  const pageDescription = escapeHTML(world.subtitle);

  const html = `<!DOCTYPE html>
<html lang="en">

<head>

  <meta charset="UTF-8">

  <meta name="viewport" content="width=device-width, initial-scale=1">

  <meta
    name="description"
    content="${pageDescription}"
  >

  <meta name="author" content="${escapeHTML(DEFAULT_AUTHOR)}">

  <meta property="og:title" content="${pageTitle} | Heartbeats & Hypotheses">

  <meta property="og:description" content="${pageDescription}">

  <meta property="og:type" content="website">

  <link rel="canonical" href="${siteUrl}/${world.slug}/">

  <title>${pageTitle} | Heartbeats & Hypotheses</title>

  <link rel="stylesheet" href="/style.css">

</head>

<body class="world-page world-page--${world.className}">

  <div class="world-page-progress" aria-hidden="true"></div>

  <header class="world-site-header">

    <a href="/" class="world-brand">
      H<span>&</span>H.
    </a>

    <nav class="world-header-nav">
      <a href="/">Home</a>
      <a href="/#worlds">The three worlds</a>
      <a href="/#about">About</a>
    </nav>

  </header>

  <main>

    <section class="world-hero">

      <a href="/" class="world-back-link">
        ← Back to the homepage
      </a>

      <div class="world-hero-content">

        <p class="world-eyebrow">
          ${escapeHTML(world.eyebrow)}
        </p>

        <h1>${pageTitle}</h1>

        <p class="world-hero-description">
          ${pageDescription}
        </p>

        <span class="world-hero-note">
          ${escapeHTML(world.note)}
        </span>

      </div>

      <div class="world-hero-bottom">

        <span>${worldArticles.length} ${
          worldArticles.length === 1 ? "STORY" : "STORIES"
        }</span>

        <span>AN H&H COLLECTION</span>

      </div>

    </section>

    <section class="world-articles-section">

      <div class="world-section-heading">

        <div>
          <p class="world-section-eyebrow">THE COLLECTION</p>
          <h2>${escapeHTML(world.intro)}</h2>
        </div>

        <p class="world-section-count">
          ${String(worldArticles.length).padStart(2, "0")} STORIES
        </p>

      </div>

      <div class="world-article-grid">

        ${worldCards}

      </div>

    </section>

    <section class="world-switch-section">

      <p>THERE'S MORE TO EXPLORE</p>

      <h2>Three worlds. One curious mind.</h2>

      <nav class="world-switch-nav">
        ${createWorldNavigation(worldName)}
      </nav>

    </section>

  </main>

  <footer class="world-page-footer">

    <a href="/" class="world-footer-brand">
      Heartbeats & Hypotheses
    </a>

    <p>Where science meets the human experience.</p>

    <a href="/#newsletter">Letters from the journal ↗</a>

    <span>© ${new Date().getFullYear()} Akriti Charak</span>

  </footer>

  <script>
    (function () {
      const progress = document.querySelector(".world-page-progress");

      function updateProgress() {
        const total =
          document.documentElement.scrollHeight - window.innerHeight;

        const value = total > 0
          ? (window.scrollY / total) * 100
          : 0;

        progress.style.width =
          Math.min(100, Math.max(0, value)) + "%";
      }

      window.addEventListener("scroll", updateProgress, {
        passive: true
      });

      window.addEventListener("resize", updateProgress);

      updateProgress();
    })();
  </script>

</body>

</html>`;

  const worldDir = path.join(root, world.slug);

  fs.mkdirSync(worldDir, { recursive: true });

  fs.writeFileSync(
    path.join(worldDir, "index.html"),
    html,
    "utf8"
  );

  console.log(
    `Generated ${worldName} page (${worldArticles.length} article(s)).`
  );
}

for (const [worldName, world] of Object.entries(WORLDS)) {
  createWorldPage(worldName, world);
}

// =====================================
// GENERATE INDIVIDUAL ARTICLE PAGES
// =====================================

for (const article of articles) {
  const world = getWorld(article.category);

  const sameWorldArticles = articles.filter(
    item => item.category === article.category
  );

  const currentIndex = sameWorldArticles.findIndex(
    item => item.slug === article.slug
  );

  const nextArticle = sameWorldArticles[currentIndex + 1];

  const pageDir = path.join(articlesDir, article.slug);

  fs.mkdirSync(pageDir, { recursive: true });

  const title = escapeHTML(article.title);
  const description = escapeHTML(article.description);
  const category = escapeHTML(world.title);
  const author = escapeHTML(article.author);

  const formattedDate = formatDate(article.date);

  const image = article.image
    ? `<img
        src="${getArticleImage(article.image)}"
        alt="${title}"
        loading="eager"
      >`
    : "";

  const imageCaption = article.imageCaption
    ? `<p class="article-image-caption">
        ${escapeHTML(article.imageCaption)}
      </p>`
    : "";

  const heroImage = image
    ? `<div class="article-cover">
        ${image}
        ${imageCaption}
      </div>`
    : "";

  const metadata = [
    `By ${author}`,
    formattedDate,
    `${article.readingTime} min read`
  ].filter(Boolean).join(" • ");

  const sources = renderReferences(
    article.references || article.sources
  );

  const authorImage = article.authorImage
    ? `<img
        src="${getArticleImage(article.authorImage)}"
        alt="Portrait of ${author}"
        loading="lazy"
      >`
    : "";

  const authorCard = `
    <section class="author-card">

      ${authorImage}

      <div>
        <h3>Written by ${author}</h3>

        <p>${escapeHTML(AUTHOR_BIO)}</p>

        <a href="/#about">More about me →</a>

        &nbsp;&nbsp;

        <a href="/#journal">Explore the journal →</a>
      </div>

    </section>
  `;

  let readNext = "";

  if (nextArticle) {
    const nextImage = nextArticle.image
      ? `<img
          src="${getArticleImage(nextArticle.image)}"
          alt="${escapeHTML(nextArticle.title)}"
          loading="lazy"
        >`
      : "";

    readNext = `
      <section class="read-next">

        <p class="read-next-label">
          MORE FROM ${escapeHTML(world.title.toUpperCase())}
        </p>

        <a
          class="read-next-card"
          href="${getArticleUrl(nextArticle)}"
        >

          ${nextImage}

          <div>
            <h3>${escapeHTML(nextArticle.title)}</h3>

            <p>${escapeHTML(nextArticle.description)}</p>

            <span>Read next →</span>
          </div>

        </a>

      </section>
    `;
  }

  const articleUrl =
    `${siteUrl}${getArticleUrl(article)}`;

  const imageMeta = article.image
    ? `<meta property="og:image" content="${escapeHTML(
        /^https?:\/\//i.test(article.image)
          ? article.image
          : siteUrl + "/" + String(article.image).replace(/^\/+/, "")
      )}">`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">

<head>

  <meta charset="UTF-8">

  <meta name="viewport" content="width=device-width, initial-scale=1">

  <meta name="description" content="${description}">

  <meta name="author" content="${author}">

  <meta property="og:title" content="${title}">

  <meta property="og:description" content="${description}">

  <meta property="og:type" content="article">

  <meta property="og:url" content="${escapeHTML(articleUrl)}">

  ${imageMeta}

  <link rel="canonical" href="${escapeHTML(articleUrl)}">

  <title>${title} | Heartbeats & Hypotheses</title>

  <link rel="stylesheet" href="/style.css">

</head>

<body class="article-page">

  <div class="reading-progress">
    <div class="reading-progress-bar" id="reading-progress-bar"></div>
  </div>

  <header class="article-site-header">

    <a href="/" class="article-brand">
      Heartbeats <span>&</span> Hypotheses
    </a>

    <p>Where science meets the human experience.</p>

    <nav>
      <a href="/">Home</a>
      <a href="/#journal">Journal</a>
      <a href="/#about">About Me</a>
    </nav>

  </header>

  <main class="article-container">

    <a href="/${world.slug}/" class="article-back">
      ← Back to ${category}
    </a>

    <header class="article-heading">

      <p class="article-kicker">
        <a href="/${world.slug}/">${category}</a>
      </p>

      <h1>${title}</h1>

      ${description
        ? `<p class="article-subtitle">${description}</p>`
        : ""}

      <div class="article-meta">
        <span>${escapeHTML(metadata)}</span>
      </div>

    </header>

    ${heroImage}

    <article class="article-body">

      ${marked.parse(article.body || "")}

    </article>

    ${sources}

    ${authorCard}

    ${readNext}

    <footer class="article-ending">

      <span>♡</span>

      <p>Thank you for being curious.</p>

      <a href="/${world.slug}/">
        Explore ${category} →
      </a>

    </footer>

  </main>

  <footer class="article-footer">

    <p>Heartbeats & Hypotheses</p>

    <span>Where science meets the human experience.</span>

  </footer>

  <script>
    (function () {

      const progressBar = document.getElementById(
        "reading-progress-bar"
      );

      function updateProgress() {

        const scrollableHeight =
          document.documentElement.scrollHeight -
          window.innerHeight;

        const progress = scrollableHeight > 0
          ? (window.scrollY / scrollableHeight) * 100
          : 0;

        progressBar.style.width =
          Math.min(100, Math.max(0, progress)) + "%";
      }

      window.addEventListener("scroll", updateProgress, {
        passive: true
      });

      window.addEventListener("resize", updateProgress);

      updateProgress();

    })();
  </script>

</body>

</html>`;

  fs.writeFileSync(
    path.join(pageDir, "index.html"),
    html,
    "utf8"
  );
}

console.log("Individual article pages generated.");

// =====================================
// GENERATE XML SITEMAP
// =====================================

function getLastModified(date) {
  if (!date) return "";

  const parsed = new Date(date);

  if (isNaN(parsed.getTime())) return "";

  return `<lastmod>${parsed.toISOString().split("T")[0]}</lastmod>`;
}

const sitemapEntries = [
  {
    url: `${siteUrl}/`,
    lastmod: ""
  },

  ...Object.values(WORLDS).map(world => ({
    url: `${siteUrl}/${world.slug}/`,
    lastmod: ""
  })),

  ...articles.map(article => ({
    url: `${siteUrl}${getArticleUrl(article)}`,
    lastmod: getLastModified(article.date)
  }))
];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">

${sitemapEntries.map(entry => `
  <url>
    <loc>${escapeXML(entry.url)}</loc>
    ${entry.lastmod}
  </url>
`).join("\n")}

</urlset>`;

fs.writeFileSync(
  path.join(root, "sitemap.xml"),
  sitemap,
  "utf8"
);

console.log("Sitemap generated successfully!");
console.log(`Included ${sitemapEntries.length} URL(s).`);

// =====================================
// GENERATE RSS FEED
// =====================================

const rssItems = articles.map(article => {
  const articleUrl =
    `${siteUrl}${getArticleUrl(article)}`;

  const pubDate = article.date
    ? new Date(article.date)
    : null;

  const validDate =
    pubDate && !isNaN(pubDate.getTime());

  return `
    <item>

      <title>${escapeXML(article.title)}</title>

      <link>${escapeXML(articleUrl)}</link>

      <guid isPermaLink="true">${escapeXML(articleUrl)}</guid>

      <description>${escapeXML(article.description)}</description>

      <author>${escapeXML(article.author)}</author>

      <category>${escapeXML(article.category)}</category>

      ${validDate
        ? `<pubDate>${pubDate.toUTCString()}</pubDate>`
        : ""}

    </item>
  `;
}).join("\n");

const rss = `<?xml version="1.0" encoding="UTF-8"?>

<rss version="2.0">

  <channel>

    <title>Heartbeats &amp; Hypotheses</title>

    <link>${siteUrl}</link>

    <description>
      Where science meets the human experience.
    </description>

    <language>en-us</language>

    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>

    ${rssItems}

  </channel>

</rss>`;

fs.writeFileSync(
  path.join(root, "rss.xml"),
  rss,
  "utf8"
);

console.log("RSS feed generated successfully!");

console.log(
  `Build complete: ${articles.length} article(s), 3 world pages, homepage archive, sitemap and RSS feed.`
);
