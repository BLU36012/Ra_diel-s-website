/* ------------------------------------------------------------------
   apps.js — the windowed apps. Each returns a spec for WindowManager.
   ------------------------------------------------------------------ */

import { ABOUT, PROJECTS, NOTES, CONTACT, PROFILE } from './fs.js';
import { mountTerminal } from './terminal.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function makeApps({ setTheme, getTheme, reboot, openApp }) {
  return {
    about: {
      title: 'About — radiel',
      width: 620,
      height: 500,
      render(body) {
        body.innerHTML = `
          <div class="pane">
            <h2>Radiel</h2>
            <p class="lede">${esc(ABOUT.lede)}</p>
            ${ABOUT.body.map((p) => `<p>${esc(p)}</p>`).join('')}
            <h3>Details</h3>
            <dl class="rows">
              ${ABOUT.rows.map(([k, v]) => `
                <div class="row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
            </dl>
            <h3>Contact</h3>
            <dl class="rows">
              ${CONTACT.map(([k, href, label]) => `
                <div class="row">
                  <dt>${esc(k)}</dt>
                  <dd>${href
                    ? `<a href="${esc(href)}" target="_blank" rel="noreferrer noopener">${esc(label)}</a>`
                    : esc(label)}</dd>
                </div>`).join('')}
            </dl>
          </div>`;
      },
    },

    projects: {
      title: 'Projects',
      width: 720,
      height: 520,
      render(body) {
        body.innerHTML = `
          <div class="pane">
            <h2>Projects</h2>
            <p class="lede">Four things worth showing. The rest is in the terminal.</p>
            <div class="cards">
              ${PROJECTS.map((p) => `
                <article class="card">
                  <div class="card__top">
                    <span class="card__name">${esc(p.name)}</span>
                    <span class="card__year">${esc(p.year)}</span>
                  </div>
                  <span class="status" data-s="${esc(p.status)}">${esc(p.status)}</span>
                  <p class="card__desc">${esc(p.desc)}</p>
                  <div class="card__tags">
                    ${p.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}
                  </div>
                </article>`).join('')}
            </div>
          </div>`;
      },
    },

    notes: {
      title: 'Notes',
      width: 600,
      height: 470,
      render(body) {
        body.innerHTML = `
          <div class="pane">
            <h2>Notes</h2>
            <p class="lede">Short entries, kept mostly for me.</p>
            <div class="notes">
              ${NOTES.map((n) => `
                <article class="note">
                  <time datetime="${esc(n.date)}">${esc(n.date)}</time>
                  <p>${esc(n.text)}</p>
                </article>`).join('')}
            </div>
          </div>`;
      },
    },

    terminal: {
      title: `${PROFILE.user}@${PROFILE.host}: ~`,
      width: 740,
      height: 480,
      render(body) {
        return mountTerminal(body, { openApp, setTheme, getTheme, reboot });
      },
    },

    settings: {
      title: 'Settings',
      width: 560,
      height: 400,
      render(body) {
        body.innerHTML = `
          <div class="pane">
            <h2>Settings</h2>
            <p class="lede">Stored in this browser only.</p>

            <div class="setting">
              <span class="setting__label">
                <b>Theme</b>
                <small>Repaints the desktop, windows and the aurora behind them.</small>
              </span>
              <span class="swatches" role="group" aria-label="Theme">
                ${['aurora', 'ember', 'slate'].map((t) => `
                  <button class="swatch" type="button" data-theme="${t}"
                          aria-label="${t}" aria-pressed="false"></button>`).join('')}
              </span>
            </div>

            <div class="setting">
              <span class="setting__label">
                <b>Replay the intro</b>
                <small>Plays the loading sequence again from the beginning.</small>
              </span>
              <button class="btn" type="button" data-action="replay">Replay</button>
            </div>

            <div class="setting">
              <span class="setting__label">
                <b>Reset</b>
                <small>Clears the saved theme and the "intro already played" flag.</small>
              </span>
              <button class="btn" type="button" data-action="reset">Clear data</button>
            </div>
          </div>`;

        const swatches = [...body.querySelectorAll('.swatch')];
        const sync = () => {
          const cur = getTheme();
          swatches.forEach((s) =>
            s.setAttribute('aria-pressed', String(s.dataset.theme === cur)));
        };
        sync();

        swatches.forEach((s) =>
          s.addEventListener('click', () => { setTheme(s.dataset.theme); sync(); }));

        body.querySelector('[data-action="replay"]')
          .addEventListener('click', () => reboot());

        body.querySelector('[data-action="reset"]')
          .addEventListener('click', (e) => {
            try {
              localStorage.removeItem('radiel.theme');
              sessionStorage.removeItem('radiel.booted');
            } catch { /* private mode: nothing to clear */ }
            setTheme('aurora');
            sync();
            e.currentTarget.textContent = 'Cleared';
            setTimeout(() => { e.currentTarget.textContent = 'Clear data'; }, 1400);
          });

        document.addEventListener('radiel:theme', sync);
        return () => document.removeEventListener('radiel:theme', sync);
      },
    },
  };
}
