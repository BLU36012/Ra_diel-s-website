/* ------------------------------------------------------------------
   apps.js: the windowed apps. Each returns a spec for WindowManager.
   ------------------------------------------------------------------ */

import { ABOUT, EDUCATION, EXPERIENCE, ACTIVITIES, PROJECTS, NOTES, CONTACT, PROFILE } from './fs.js';
import { mountTerminal } from './terminal.js';
import { mountGames } from './games.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function makeApps({ setTheme, getTheme, setCypher, getCypher, reboot, openApp }) {
  return {
    about: {
      title: `About: ${PROFILE.name}`,
      width: 620,
      height: 500,
      render(body) {
        body.innerHTML = `
          <div class="pane">
            <h2>${esc(PROFILE.name)}</h2>
            <p class="card__year">${esc(PROFILE.title)}</p>
            <p class="lede">${esc(ABOUT.lede)}</p>
            ${ABOUT.body.map((p) => `<p>${esc(p)}</p>`).join('')}
            <h3>Details</h3>
            <dl class="rows">
              ${ABOUT.rows.map(([k, v]) => `
                <div class="row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
            </dl>
            <h3>Education</h3>
            <article class="card">
              <div class="card__top">
                <span class="card__name">${esc(EDUCATION.school)}</span>
                <span class="card__year">${esc(EDUCATION.when)}</span>
              </div>
              <p class="card__desc">${esc(EDUCATION.degree)} &middot; ${esc(EDUCATION.where)} &middot; GPA ${esc(EDUCATION.gpa)}</p>
              <p class="card__desc">${esc(EDUCATION.honors.join(' · '))}</p>
              <div class="card__tags">
                ${EDUCATION.courses.map((c) => `<span class="tag">${esc(c)}</span>`).join('')}
              </div>
            </article>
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
        const card = (p) => `
          <article class="card${p.featured ? ' card--wide' : ''}">
            <div class="card__top">
              <span class="card__name">${p.repo
                ? `<a href="${esc(p.repo)}" target="_blank" rel="noreferrer noopener">${esc(p.name)}</a>`
                : esc(p.name)}</span>
              <span class="card__year">${esc(p.year)}</span>
            </div>
            <span class="status" data-s="${esc(p.status)}">${esc(p.status)}</span>
            <p class="card__desc">${esc(p.desc)}</p>
            ${p.detail?.length
              ? `<ul class="card__list">${p.detail.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>`
              : ''}
            <div class="card__tags">
              ${p.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}
            </div>
          </article>`;

        const featured = PROJECTS.filter((p) => p.featured);
        const rest = PROJECTS.filter((p) => !p.featured);

        body.innerHTML = `
          <div class="pane">
            <h2>Projects</h2>
            <p class="lede">Coursework and personal builds. Names link to the repository.</p>
            <h3>Selected work</h3>
            <div class="cards">${featured.map(card).join('')}</div>
            <h3>Also on the shelf</h3>
            <div class="cards">${rest.map(card).join('')}</div>
          </div>`;
      },
    },

    experience: {
      title: 'Experience',
      width: 700,
      height: 520,
      render(body) {
        body.innerHTML = `
          <div class="pane">
            <h2>Experience</h2>
            <p class="lede">Where the work has been paid for, and what it taught me.</p>
            <div class="roles">
              ${EXPERIENCE.map((r) => `
                <article class="role">
                  <div class="role__head">
                    <span class="role__title">${esc(r.role)}</span>
                    <span class="role__when">${esc(r.when)}</span>
                  </div>
                  <p class="role__org">${esc(r.org)} &middot; ${esc(r.where)}</p>
                  <ul class="role__list">
                    ${r.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}
                  </ul>
                </article>`).join('')}
            </div>
            <h3>Activities</h3>
            <ul class="card__list">
              ${ACTIVITIES.map(([k, v]) => `
                <li><b>${esc(k)}</b>: ${esc(v)}</li>`).join('')}
            </ul>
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

    games: {
      title: 'Games',
      width: 560,
      height: 640,
      render(body) {
        return mountGames(body);
      },
    },

    terminal: {
      title: `${PROFILE.user}@${PROFILE.host}: ~`,
      width: 740,
      height: 480,
      render(body) {
        return mountTerminal(body, { openApp, setTheme, getTheme, setCypher, getCypher, reboot });
      },
    },

    settings: {
      title: 'Settings',
      width: 580,
      height: 486,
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
                <b>Cypher</b>
                <small>Sets every word in Lahai-Roi. Digits and punctuation stay as they are.</small>
              </span>
              <button class="switch" type="button" data-action="cypher"
                      role="switch" aria-label="Cypher" aria-pressed="false"></button>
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
                <small>Clears the saved theme, cypher, high scores and the "intro already played" flag.</small>
              </span>
              <button class="btn" type="button" data-action="reset">Clear data</button>
            </div>
          </div>`;

        const swatches = [...body.querySelectorAll('.swatch')];
        const cypherBtn = body.querySelector('[data-action="cypher"]');
        const sync = () => {
          const cur = getTheme();
          swatches.forEach((s) =>
            s.setAttribute('aria-pressed', String(s.dataset.theme === cur)));
          cypherBtn.setAttribute('aria-pressed', String(getCypher()));
        };
        sync();

        cypherBtn.addEventListener('click', () => { setCypher(!getCypher()); sync(); });

        swatches.forEach((s) =>
          s.addEventListener('click', () => { setTheme(s.dataset.theme); sync(); }));

        body.querySelector('[data-action="replay"]')
          .addEventListener('click', () => reboot());

        body.querySelector('[data-action="reset"]')
          .addEventListener('click', (e) => {
            try {
              localStorage.removeItem('radiel.theme');
              localStorage.removeItem('radiel.cypher');
              localStorage.removeItem('radiel.games.best');
              sessionStorage.removeItem('radiel.booted');
            } catch { /* private mode: nothing to clear */ }
            setTheme('aurora');
            setCypher(false);
            sync();
            e.currentTarget.textContent = 'Cleared';
            setTimeout(() => { e.currentTarget.textContent = 'Clear data'; }, 1400);
          });

        document.addEventListener('radiel:theme', sync);
        document.addEventListener('radiel:cypher', sync);
        return () => {
          document.removeEventListener('radiel:theme', sync);
          document.removeEventListener('radiel:cypher', sync);
        };
      },
    },
  };
}
