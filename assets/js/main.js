/* FluxSentinel interactive utilities: mobile nav, article filtering, direct /api/contact submission */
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

  // Direct contact form submission via Cloudflare Worker /api/contact (Resend)
  var inquiryForm = document.querySelector("[data-inquiry-form]");
  if (inquiryForm) {
    inquiryForm.addEventListener("submit", async function (event) {
      event.preventDefault();

      var statusEl = document.querySelector("[data-form-status]");
      var submitBtn = inquiryForm.querySelector("[data-submit-btn]");
      var defaultLabel = submitBtn ? submitBtn.textContent : "Send Technical Inquiry";

      var formData = new FormData(inquiryForm);
      var payload = {
        name: String(formData.get("name") || "").trim(),
        company: String(formData.get("company") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        topic: String(formData.get("topic") || "General Technical Inquiry").trim(),
        platform: String(formData.get("platform") || "Not specified").trim(),
        message: String(formData.get("message") || "").trim(),
        website: String(formData.get("website") || "").trim()
      };

      if (statusEl) {
        statusEl.className = "form-status";
        statusEl.textContent = "Sending your inquiry...";
      }
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Sending...";
      }

      try {
        var response = await fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        var result = {};
        try {
          result = await response.json();
        } catch (_err) {
          result = {};
        }

        if (response.ok && result.ok) {
          if (statusEl) {
            statusEl.className = "form-status is-success";
            statusEl.textContent =
              result.message || "Thank you — your inquiry has been sent to FluxSentinel.";
          }
          inquiryForm.reset();
        } else {
          if (statusEl) {
            statusEl.className = "form-status is-error";
            statusEl.textContent =
              result.error ||
              "Unable to send right now. Please email info@fluxsentinel.com directly.";
          }
        }
      } catch (_networkErr) {
        if (statusEl) {
          statusEl.className = "form-status is-error";
          statusEl.textContent =
            "Network error while sending. Please email info@fluxsentinel.com directly.";
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = defaultLabel;
        }
      }
    });
  }
})();
