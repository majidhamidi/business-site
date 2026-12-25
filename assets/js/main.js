/* FluxSentinel interactive utilities: mobile nav, article filtering, mailto inquiry helper */
(function () {
  "use strict";

  // Mobile navigation drawer
  var navToggle = document.querySelector("[data-nav-toggle]");
  var siteNav = document.querySelector("[data-site-nav]");

  if (navToggle && siteNav) {
    navToggle.addEventListener("click", function () {
      var expanded = navToggle.getAttribute("aria-expanded") === "true";
      navToggle.setAttribute("aria-expanded", String(!expanded));
      siteNav.classList.toggle("is-open", !expanded);
    });
  }

  // Category filter on Articles page
  var filterButtons = document.querySelectorAll("[data-filter]");
  var articleCards = document.querySelectorAll("[data-category]");

  if (filterButtons.length > 0 && articleCards.length > 0) {
    filterButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-filter");

        filterButtons.forEach(function (b) {
          b.classList.remove("active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-pressed", "true");

        articleCards.forEach(function (card) {
          var categories = (card.getAttribute("data-category") || "").split(" ");
          var show = target === "all" || categories.indexOf(target) !== -1;
          card.classList.toggle("is-hidden", !show);
        });
      });
    });
  }

  // Static-host-safe contact form -> opens structured email draft
  var inquiryForm = document.querySelector("[data-inquiry-form]");
  if (inquiryForm) {
    inquiryForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var formData = new FormData(inquiryForm);
      var name = String(formData.get("name") || "").trim();
      var company = String(formData.get("company") || "").trim();
      var email = String(formData.get("email") || "").trim();
      var topic = String(formData.get("topic") || "General Technical Inquiry").trim();
      var platform = String(formData.get("platform") || "Not specified").trim();
      var message = String(formData.get("message") || "").trim();

      var subject = "[FluxSentinel Inquiry] " + topic + (company ? " - " + company : "");
      var bodyLines = [
        "Name: " + name,
        "Company: " + (company || "N/A"),
        "Reply Email: " + email,
        "Focus Area: " + topic,
        "Target Silicon / Platform: " + platform,
        "",
        "Project Details:",
        message
      ];

      var mailtoUrl =
        "mailto:info@fluxsentinel.com?subject=" +
        encodeURIComponent(subject) +
        "&body=" +
        encodeURIComponent(bodyLines.join("\n"));

      var statusEl = document.querySelector("[data-form-status]");
      if (statusEl) {
        statusEl.textContent =
          "Opening your email client with a pre-filled engineering brief to info@fluxsentinel.com.";
      }

      window.location.href = mailtoUrl;
    });
  }
})();
