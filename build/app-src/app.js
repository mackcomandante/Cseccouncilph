/**
 * CSCP Member Platform — hash router.
 *
 * Every screen ships in the page as a <template>; navigating swaps the cloned
 * template into the shell. No framework, no build step at runtime: the design
 * system is plain CSS and the screens are plain markup lifted from the
 * prototype, so the router's only jobs are choosing a screen, lighting the
 * right rail item, and making the elements the mockups implied were navigable
 * actually navigate.
 */
(function () {
  'use strict';

  var ROUTES = window.CSCP_ROUTES || {};
  var RAILS = window.CSCP_RAILS || {};

  /** URL path → screen key. Detail screens keep a readable nested path. */
  var PATHS = {
    '/': 'sign-in',
    '/sign-in': 'sign-in',
    '/apply': 'apply',
    '/dashboard': 'dashboard',
    '/directory': 'directory',
    '/profile': 'profile',
    '/events': 'events',
    '/events/summit': 'event-detail',
    '/learning': 'learning',
    '/learning/course': 'course',
    '/messages': 'messages',
    '/messages/thread': 'thread',
    '/announcements': 'announcements',
    '/partners': 'partners',
    '/about': 'about',
  };

  var TITLES = {
    'sign-in': 'Sign in',
    apply: 'Apply for membership',
    dashboard: 'Dashboard',
    directory: 'Members directory',
    profile: 'Member profile',
    events: 'Events',
    'event-detail': 'National Cyber Resilience Summit 2026',
    learning: 'Learning',
    course: 'Incident Response Fundamentals',
    messages: 'Messages',
    thread: 'Thread',
    announcements: 'Announcements',
    partners: 'Partners',
    about: 'About the Council',
  };

  var app = document.getElementById('app');

  function screenNode(key) {
    var tpl = document.querySelector('template[data-screen="' + key + '"]');
    if (!tpl) throw new Error('no template for screen "' + key + '"');
    return tpl.content.cloneNode(true);
  }

  /**
   * Turn the elements a mockup only *implied* were navigable into real links.
   * Rules match by exact trimmed text (optionally climbing to the enclosing
   * row or card) or by a selector; matched elements get a `data-link`, which
   * the delegated click handler below acts on. Nothing in the markup is
   * rewritten, so the screens stay diffable against the prototype.
   */
  function wireLinks(root, rules) {
    rules.forEach(function (rule) {
      var targets;
      if (rule.selector) {
        targets = [].slice.call(root.querySelectorAll(rule.selector));
      } else {
        targets = deepest(root, function (el) {
          var text = el.textContent.trim();
          return rule.text ? text === rule.text : text.indexOf(rule.contains) !== -1;
        });
      }
      targets.forEach(function (el) {
        if (rule.closest) el = el.closest(rule.closest) || el;
        if (!el || el.dataset.link) return;
        el.dataset.link = rule.href;
        el.setAttribute('role', 'link');
        el.setAttribute('tabindex', '0');
      });
    });
  }

  /** Elements passing `pred` that contain no other element passing it. */
  function deepest(root, pred) {
    var hits = [].filter.call(root.querySelectorAll('*'), pred);
    return hits.filter(function (el) {
      return !hits.some(function (other) {
        return other !== el && el.contains(other);
      });
    });
  }

  function render(key) {
    var route = ROUTES[key] || {};
    app.textContent = '';
    app.className = route.standalone ? 'app-standalone' : 'app-shell';
    app.dataset.screen = key;

    if (!route.standalone && route.rail) {
      var rail = document.createElement('div');
      rail.innerHTML = RAILS[route.rail] || '';
      app.appendChild(rail.firstElementChild);
    }

    var main = document.createElement('main');
    main.className = 'app-main';
    main.appendChild(screenNode(key));
    app.appendChild(main);

    wireLinks(main, route.links || []);
    document.title = 'CSCP — ' + (TITLES[key] || key);
    main.scrollTop = 0;
  }

  function route() {
    var path = (location.hash || '#/').slice(1) || '/';
    var key = PATHS[path];
    if (!key) {
      location.replace('#/dashboard');
      return;
    }
    render(key);
  }

  /**
   * Navigate to a `#/route`. Normally the hash change drives `route()`; where
   * the page is embedded in a frame that won't take a hash write, fall back to
   * rendering directly so the app still works.
   */
  function navigate(href) {
    var path = href.slice(1);
    location.hash = href;
    if ((location.hash || '').slice(1) !== path) render(PATHS[path] || 'dashboard');
  }

  // One delegated handler for both the rail's anchors and the elements
  // wireLinks marked up.
  function follow(e) {
    if (!e.target.closest) return;
    var el = e.target.closest('a[href^="#/"], [data-link]');
    if (!el) return;
    e.preventDefault();
    navigate(el.dataset.link || el.getAttribute('href'));
  }

  document.addEventListener('click', follow);
  // Anchors fire a click on Enter; the linkified divs don't, so route them here.
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-link]')) follow(e);
  });

  window.addEventListener('hashchange', route);
  route();
})();
