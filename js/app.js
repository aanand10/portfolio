document.addEventListener("DOMContentLoaded", function () {
  // Initialize components
  initComponents();

  // Initialize the dot-matrix globes (hero + journey section)
  if (window.PortfolioGlobe) {
    window.PortfolioGlobe.initPortfolioGlobes(siteData);
  }

  // Add event listeners
  addEventListeners();

  // Reveal sections as they scroll into view
  initSectionReveals();
});

// Viewers who ask for less motion get final states, never shortened animations
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Initialize all components with data from siteData object
function initComponents() {
  // Navigation
  document.getElementById("navigation").innerHTML = renderNavigation(
    siteData.navigation
  );

  // Hero
  document.getElementById("hero").innerHTML = renderHero(siteData.hero);

  // About
  document.getElementById("about").innerHTML = renderAbout(siteData.about);

  // Journey
  if (siteData.journey && document.getElementById("journey")) {
    document.getElementById("journey").innerHTML = renderJourney(siteData.journey);
  }

  // Experience
  document.getElementById("experience").innerHTML = renderExperience(
    siteData.experience
  );

  // Internships
  if (siteData.internships && document.getElementById("internships")) {
    document.getElementById("internships").innerHTML = renderInternships(
      siteData.internships
    );
  }

  // Skills
  document.getElementById("skills").innerHTML = renderSkills(siteData.skills);

  // Projects
  document.getElementById("projects").innerHTML = renderProjects(
    siteData.projects
  );

  // Blogs
  document.getElementById("blogs").innerHTML = renderBlogs(siteData.blogs);

  // Contact
  document.getElementById("contact").innerHTML = renderContact(
    siteData.contact
  );

  // Footer
  document.getElementById("footer").innerHTML = renderFooter(siteData.footer);

  // Give each section's heading the id its aria-labelledby points at
  document.querySelectorAll(".section").forEach((section) => {
    const heading = section.querySelector(".section-title");
    if (heading) heading.id = section.id + "-title";
  });
}

// Add all event listeners for interactive elements
function addEventListeners() {
  // Smooth scrolling for navigation links
  const navLinks = document.querySelectorAll('a[href^="#"]');

  navLinks.forEach((link) => {
    link.addEventListener("click", function (e) {
      // Only if the link points to an ID on the page
      const targetId = this.getAttribute("href");
      if (targetId === "#") return;

      const targetElement = document.querySelector(targetId);

      if (targetElement) {
        e.preventDefault();

        // Scroll to the target with offset for fixed navigation
        const headerOffset = 80;
        const elementPosition = targetElement.getBoundingClientRect().top;
        const offsetPosition =
          elementPosition + window.pageYOffset - headerOffset;

        window.scrollTo({
          top: offsetPosition,
          behavior: reducedMotion.matches ? "auto" : "smooth",
        });

        // Anchor links move the viewport but not focus — move it explicitly so
        // keyboard and screen-reader users land where sighted users do.
        targetElement.setAttribute("tabindex", "-1");
        targetElement.focus({ preventScroll: true });
      }
    });
  });

  // Animate geometric elements
  const geometricElements = document.querySelectorAll(".geometric-element");
  geometricElements.forEach((element) => {
    element.style.animationDelay = Math.random() * 2 + "s";
  });

  // Window resize handling for responsive layout
  window.addEventListener("resize", handleResize);
  handleResize(); // Call once on init
}

// Sections start hidden only when JS is present (see the `.js` guard in the
// stylesheet), so a failure here can never leave the page blank.
function initSectionReveals() {
  const sections = document.querySelectorAll(".section");

  const revealAll = () =>
    sections.forEach((section) => section.classList.add("section-visible"));

  if (reducedMotion.matches || !("IntersectionObserver" in window)) {
    revealAll();
    return;
  }

  const sectionObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("section-visible");
        // One-shot reveal: stop watching once a section has played
        observer.unobserve(entry.target);
      });
    },
    // A small bottom inset means a section commits as it enters, and sections
    // taller than the viewport still trigger (a ratio threshold would not).
    { rootMargin: "0px 0px -12% 0px" }
  );

  sections.forEach((section) => sectionObserver.observe(section));

  // If the preference flips mid-session, drop straight to final states
  reducedMotion.addEventListener("change", (event) => {
    if (event.matches) {
      sectionObserver.disconnect();
      revealAll();
    }
  });

  // Track the section currently in view for the nav's active state
  const navObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) highlightNavLink(entry.target.id);
      });
    },
    { rootMargin: "-45% 0px -45% 0px" }
  );

  sections.forEach((section) => navObserver.observe(section));
}

function highlightNavLink(sectionId) {
  const navLinks = document.querySelectorAll(".navigation a");

  navLinks.forEach((link) => {
    const linkHref = link.getAttribute("href").substring(1); // Remove #

    if (linkHref === sectionId) {
      link.classList.add("active");
      link.setAttribute("aria-current", "true");
    } else {
      link.classList.remove("active");
      link.removeAttribute("aria-current");
    }
  });
}

// Handle responsive layout adjustments
function handleResize() {
  const isMobile = window.innerWidth < 768;
  const isTablet = window.innerWidth >= 768 && window.innerWidth < 1024;

  // Add mobile-specific classes — grid columns themselves are handled by the
  // stylesheet's media queries, so nothing here writes inline styles that
  // would have to be unwound on the way back up to desktop.
  document.body.classList.toggle("is-mobile", isMobile);
  document.body.classList.toggle("is-tablet", isTablet);
}
