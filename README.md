# Anand Suryawanshi — Portfolio

[![Anand Suryawanshi, Senior Frontend Engineer at Razorpay](images/og-card.jpg)](https://aanand10.github.io/portfolio/)

**Live site: [aanand10.github.io/portfolio](https://aanand10.github.io/portfolio/)**

Personal site of a senior frontend engineer who works on cross-border payments at Razorpay and built geospatial tools before that. Plain HTML, CSS and JavaScript, with no framework and no build step.

## What's in it

- **Payment map hero:** a WebGL dot map of the world with illustrative payments flying to Bengaluru.
- **Career staircase:** a timeline that draws itself as you scroll. The current role grows with time.
- **Experience, toolkit, writing and side projects,** in short, scannable sections.
- **Small touches:** a map-marker cursor, a portrait that gains colour as you read, and Bengaluru's local time.

## Built with

| | |
|---|---|
| Animation | [GSAP](https://gsap.com/) 3.12 with ScrollTrigger |
| Smooth scroll | [Lenis](https://github.com/darkroomengineering/lenis) 1.1 |
| Hero map | [Three.js](https://threejs.org/) 0.160 with custom shaders |
| Map data | [Natural Earth](https://www.naturalearthdata.com/) land outlines |
| Type | Inter Tight, Instrument Serif, JetBrains Mono |
| Hosting | GitHub Pages |

Libraries load from a CDN, so there is nothing to install.

## Run it locally

```bash
git clone https://github.com/aanand10/portfolio.git
cd portfolio
python3 -m http.server 8000
```

Then open http://localhost:8000. Use a server rather than opening `index.html` directly, because the hero map is a JavaScript module and browsers block those on `file://`.

## Where things live

```
index.html            all content, plus SEO tags and structured data
css/site.css          all styles; colours and fonts are variables at the top
js/site.js            scroll animation, cursor, menu, experience rows
js/field.js           the hero map and payment cards
data/world-land.js    land outlines for the map
images/  pdf/         photos, logos, icons and résumé
sitemap.xml           for search engines
```

**Common edits**

- **Text, jobs and projects:** `index.html`
- **Colours:** the variables at the top of `css/site.css`
- **Payment cards:** the `PAYMENTS` list in `js/field.js`
- **Site address:** if it changes, update the canonical link, social tags and structured data in `index.html`, and `sitemap.xml`

## Accessibility

- With reduced motion turned on, the page skips the animations and shows a still map.
- The content is plain HTML, so it can be read without JavaScript or WebGL.
- The custom cursor appears only for mouse users. Touch, reduced-motion and high-contrast users keep their own.

## Contact

[LinkedIn](https://www.linkedin.com/in/anand-suryawanshi-532a87155/) · [GitHub](https://github.com/aanand10) · [Hashnode](https://anandsuryawanshi.hashnode.dev/)
