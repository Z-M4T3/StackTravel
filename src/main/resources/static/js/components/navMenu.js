import { store } from '../state/store.js';
import { authService } from '../api/authService.js';
import { calculateExactAge, escapeHtml, getMaxBirthDateForAge, showToast } from '../utils/domHelpers.js';

export function renderNavMenu(container) {
  const state = store.getState();
  const user = state.user;
  const activeView = state.activeView;
  const activeDayCount = state.activeTrip && Array.isArray(state.activeTrip.dates) ? state.activeTrip.dates.length : 0;

  container.innerHTML = `
    <div class="nav-section">
      <div class="nav-section-title">Utazás</div>
      <ul class="nav-list">
        <li>
          <button class="nav-item-btn ${activeView === 'trips' ? 'active' : ''}" data-view="trips" type="button">
            <span>Utazások</span>
            <span class="nav-badge-pill">${state.trips.length}</span>
          </button>
        </li>
        <li>
          <button class="nav-item-btn ${activeView === 'planner' ? 'active' : ''}" data-view="planner" type="button">
            <span>Tervezés</span>
            <span class="nav-badge-pill">${state.tripItems.length}</span>
          </button>
        </li>
        <li>
          <button class="nav-item-btn ${activeView === 'calendar' ? 'active' : ''}" data-view="calendar" type="button">
            <span>Naptár</span>
            ${activeDayCount > 0 ? `<span class="nav-badge-pill">${activeDayCount} nap</span>` : ''}
          </button>
        </li>
      </ul>
    </div>

    <div class="nav-section">
      <div class="nav-section-title">Fiók</div>
      ${user ? `
        <div class="user-profile-box">
          <img src="${escapeHtml(user.picture || 'assets/icons/user.svg')}" class="user-avatar-img" alt="${escapeHtml(user.username)}" />
          <div class="user-info-text">
            <div class="user-name-label">${escapeHtml(user.username)}</div>
            <div class="user-email-label">${escapeHtml(user.email)}</div>
          </div>
        </div>
        <ul class="nav-list">
          <li>
            <button class="nav-item-btn" id="btn-open-profile" type="button">
              <span>Profil</span>
              <img src="assets/icons/user.svg" alt="" width="14" height="14" />
            </button>
          </li>
          <li>
            <button class="nav-item-btn" id="btn-logout" type="button">
              <span style="color: var(--color-danger);">Kijelentkezés</span>
              <img src="assets/icons/close.svg" alt="" width="14" height="14" />
            </button>
          </li>
        </ul>
      ` : `
        <ul class="nav-list">
          <li>
            <button class="nav-item-btn" id="btn-open-login" type="button">
              <span>Belépés</span>
              <img src="assets/icons/user.svg" alt="" width="14" height="14" />
            </button>
          </li>
          <li>
            <button class="nav-item-btn" id="btn-open-register" type="button">
              <span>Regisztráció</span>
              <img src="assets/icons/plus.svg" alt="" width="14" height="14" />
            </button>
          </li>
        </ul>
      `}
    </div>

    <div class="auth-toggle-box">
      <div class="auth-mode-badge">
        <span class="mode-dot ${user ? 'online' : 'guest'}"></span>
        <span>${user ? `Adatbázis kapcsolat (Azonosító: #${user.id})` : 'Nincs bejelentkezve'}</span>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.setActiveView(btn.dataset.view);
    });
  });

  const logoutBtn = container.querySelector('#btn-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      store.handleLogout();
      showToast('Sikeres kijelentkezés.');
    });
  }

  const loginBtn = container.querySelector('#btn-open-login');
  if (loginBtn) {
    loginBtn.addEventListener('click', () => openAuthModal('login'));
  }

  const registerBtn = container.querySelector('#btn-open-register');
  if (registerBtn) {
    registerBtn.addEventListener('click', () => openAuthModal('register'));
  }

  const profileBtn = container.querySelector('#btn-open-profile');
  if (profileBtn) {
    profileBtn.addEventListener('click', () => openAuthModal('profile'));
  }
}

export function openAuthModal(mode, extraParams = {}) {
  let modalOverlay = document.querySelector('#auth-modal-overlay');
  if (!modalOverlay) {
    modalOverlay = document.createElement('div');
    modalOverlay.id = 'auth-modal-overlay';
    modalOverlay.className = 'modal-overlay';
    document.body.appendChild(modalOverlay);
  }

  const closeModal = () => modalOverlay.classList.remove('active');
  const user = store.getState().user;

  if (mode === 'login') {
    modalOverlay.innerHTML = `
      <div class="modal-box">
        <div class="modal-header">
          <h3 class="modal-title">Belépés StackTravelbe</h3>
          <button class="modal-close-btn" id="modal-close" type="button">
            <img src="assets/icons/close.svg" alt="" width="16" height="16" />
          </button>
        </div>
        <form id="form-login">
          <div class="modal-body">
            <div class="form-group">
              <label class="form-label" for="login-username">Felhasználónév vagy E-mail</label>
              <input class="form-input" id="login-username" type="text" required placeholder="Felhasználónév vagy e-mail cím" />
            </div>
            <div class="form-group">
              <label class="form-label" for="login-password">Jelszó</label>
              <input class="form-input" id="login-password" type="password" required placeholder="Jelszó" />
            </div>
            <div style="display: flex; justify-content: flex-end;">
              <button type="button" id="btn-forgot-password" class="link-text-btn">Elfelejtett jelszó?</button>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-secondary" type="button" id="modal-cancel">Mégse</button>
            <button class="btn-primary" type="submit" id="btn-login-submit">Belépés</button>
          </div>
        </form>
      </div>
    `;

    const forgotBtn = modalOverlay.querySelector('#btn-forgot-password');
    if (forgotBtn) {
      forgotBtn.addEventListener('click', () => openAuthModal('forgot-password'));
    }

    const form = modalOverlay.querySelector('#form-login');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const submitBtn = modalOverlay.querySelector('#btn-login-submit');
      const usernameOrEmail = form.querySelector('#login-username').value;
      const password = form.querySelector('#login-password').value;
      submitBtn.disabled = true;
      try {
        const loggedUser = await authService.login({ usernameOrEmail, password });
        await store.handleLogin(loggedUser);
        closeModal();
        showToast(`Üdvözlünk, ${loggedUser.username}!`);
      } catch (err) {
        showToast(err.message || 'Sikertelen bejelentkezés.');
        submitBtn.disabled = false;
      }
    });
  } else if (mode === 'register') {
    modalOverlay.innerHTML = `
      <div class="modal-box">
        <div class="modal-header">
          <h3 class="modal-title">Új fiók létrehozása</h3>
          <button class="modal-close-btn" id="modal-close" type="button">
            <img src="assets/icons/close.svg" alt="" width="16" height="16" />
          </button>
        </div>
        <form id="form-register">
          <div class="modal-body">
            <div class="form-group">
              <label class="form-label" for="reg-username">Felhasználónév</label>
              <input class="form-input" id="reg-username" type="text" required placeholder="Felhasználónév" />
            </div>
            <div class="form-group">
              <label class="form-label" for="reg-email">E-mail cím</label>
              <input class="form-input" id="reg-email" type="email" required placeholder="E-mail cím" />
            </div>
            <div class="form-group">
              <label class="form-label" for="reg-password">Jelszó</label>
              <input class="form-input" id="reg-password" type="password" required placeholder="Jelszó" />
            </div>
            <div class="form-group">
              <label class="form-label" for="reg-birth">Születési dátum</label>
              <input class="form-input" id="reg-birth" type="date" required max="${getMaxBirthDateForAge(13)}" />
              <div class="form-help">A regisztrációhoz legalább 13 évesnek kell lenned.</div>
            </div>
            <div class="form-group">
              <label class="form-label" for="reg-picture">Profilkép webcíme (opcionális)</label>
              <input class="form-input" id="reg-picture" type="url" placeholder="https://..." />
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-secondary" type="button" id="modal-cancel">Mégse</button>
            <button class="btn-primary" type="submit" id="btn-reg-submit">Regisztráció</button>
          </div>
        </form>
      </div>
    `;

    const form = modalOverlay.querySelector('#form-register');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const submitBtn = modalOverlay.querySelector('#btn-reg-submit');
      const username = form.querySelector('#reg-username').value;
      const email = form.querySelector('#reg-email').value;
      const password = form.querySelector('#reg-password').value;
      const birthDate = form.querySelector('#reg-birth').value;
      const picture = form.querySelector('#reg-picture').value;

      if (!birthDate) {
        showToast('A születési dátum megadása kötelező.');
        return;
      }

      if (calculateExactAge(birthDate) < 13) {
        showToast('A regisztrációhoz legalább 13 évesnek kell lenned.');
        return;
      }

      submitBtn.disabled = true;
      try {
        const newUser = await authService.register({ username, email, password, birthDate, picture });
        await store.handleLogin(newUser);
        closeModal();
        showToast(`Sikeres regisztráció: ${newUser.username}!`);
      } catch (err) {
        showToast(err.message || 'Sikertelen regisztráció.');
        submitBtn.disabled = false;
      }
    });
  } else if (mode === 'forgot-password') {
    modalOverlay.innerHTML = `
      <div class="modal-box">
        <div class="modal-header">
          <h3 class="modal-title">Jelszó visszaállítása</h3>
          <button class="modal-close-btn" id="modal-close" type="button">
            <img src="assets/icons/close.svg" alt="" width="16" height="16" />
          </button>
        </div>
        <form id="form-forgot-password">
          <div class="modal-body">
            <div class="form-group">
              <label class="form-label" for="forgot-email">E-mail cím</label>
              <input class="form-input" id="forgot-email" type="email" required placeholder="Add meg a regisztrált e-mail címed" />
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <button type="button" id="btn-back-to-login" class="link-text-btn">Vissza a belépéshez</button>
              <button type="button" id="btn-have-reset-token" class="link-text-btn">Már van visszaállító kódom</button>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-secondary" type="button" id="modal-cancel">Mégse</button>
            <button class="btn-primary" type="submit" id="btn-forgot-submit">Hivatkozás küldése</button>
          </div>
        </form>
      </div>
    `;

    modalOverlay.querySelector('#btn-back-to-login').addEventListener('click', () => openAuthModal('login'));
    modalOverlay.querySelector('#btn-have-reset-token').addEventListener('click', () => openAuthModal('reset-confirm'));

    const form = modalOverlay.querySelector('#form-forgot-password');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const submitBtn = modalOverlay.querySelector('#btn-forgot-submit');
      const email = form.querySelector('#forgot-email').value;
      submitBtn.disabled = true;
      try {
        const msg = await authService.requestPasswordReset(email);
        showToast(typeof msg === 'string' && msg ? msg : 'A visszaállító hivatkozást elküldtük.');
        openAuthModal('reset-confirm');
      } catch (err) {
        showToast(err.message || 'Nem sikerült elindítani a jelszó visszaállítást.');
        submitBtn.disabled = false;
      }
    });
  } else if (mode === 'reset-confirm') {
    const prefillToken = extraParams.token || '';
    modalOverlay.innerHTML = `
      <div class="modal-box">
        <div class="modal-header">
          <h3 class="modal-title">Új jelszó megadása</h3>
          <button class="modal-close-btn" id="modal-close" type="button">
            <img src="assets/icons/close.svg" alt="" width="16" height="16" />
          </button>
        </div>
        <form id="form-reset-confirm">
          <div class="modal-body">
            <div class="form-group">
              <label class="form-label" for="reset-token">Visszaállító kód</label>
              <input class="form-input" id="reset-token" type="text" required value="${escapeHtml(prefillToken)}" placeholder="E-mailben kapott kód" />
            </div>
            <div class="form-group">
              <label class="form-label" for="reset-new-password">Új jelszó</label>
              <input class="form-input" id="reset-new-password" type="password" required placeholder="Új jelszó" />
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-secondary" type="button" id="modal-cancel">Mégse</button>
            <button class="btn-primary" type="submit" id="btn-reset-confirm-submit">Jelszó frissítése</button>
          </div>
        </form>
      </div>
    `;

    const form = modalOverlay.querySelector('#form-reset-confirm');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const submitBtn = modalOverlay.querySelector('#btn-reset-confirm-submit');
      const token = form.querySelector('#reset-token').value;
      const newPassword = form.querySelector('#reset-new-password').value;
      submitBtn.disabled = true;
      try {
        await authService.confirmPasswordReset(token, newPassword);
        showToast('A jelszó sikeresen frissítve! Most már bejelentkezhetsz.');
        openAuthModal('login');
      } catch (err) {
        showToast(err.message || 'Érvénytelen kód vagy jelszó.');
        submitBtn.disabled = false;
      }
    });
  } else if (mode === 'profile' && user) {
    modalOverlay.innerHTML = `
      <div class="modal-box modal-box-wide">
        <div class="modal-header">
          <h3 class="modal-title">Felhasználói profil (Azonosító: #${user.id})</h3>
          <button class="modal-close-btn" id="modal-close" type="button">
            <img src="assets/icons/close.svg" alt="" width="16" height="16" />
          </button>
        </div>
        <div class="profile-tabs-row">
          <button type="button" class="profile-tab-btn active" data-tab="details">Adatok szerkesztése</button>
          <button type="button" class="profile-tab-btn" data-tab="password">Jelszó csere</button>
          <button type="button" class="profile-tab-btn danger-tab" data-tab="danger">Fiók törlése</button>
        </div>

        <div class="profile-tab-pane" id="tab-pane-details">
          <form id="form-profile-update">
            <div class="modal-body">
              <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 18px;">
                <img src="${escapeHtml(user.picture || 'assets/icons/user.svg')}" class="user-avatar-img" style="width: 56px; height: 56px;" alt="" />
                <div>
                  <h4 style="font-size: 16px; font-weight: 700; color: var(--color-primary);">${escapeHtml(user.username)}</h4>
                  <div style="font-size: 13px; color: var(--color-text-muted);">${escapeHtml(user.email)}</div>
                </div>
              </div>
              <div class="form-group">
                <label class="form-label" for="prof-username">Felhasználónév</label>
                <input class="form-input" id="prof-username" type="text" required value="${escapeHtml(user.username || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="prof-email">E-mail cím</label>
                <input class="form-input" id="prof-email" type="email" required value="${escapeHtml(user.email || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="prof-birth">Születési dátum</label>
                <input class="form-input" id="prof-birth" type="date" required max="${getMaxBirthDateForAge(13)}" value="${escapeHtml(user.birthDate || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="prof-picture">Profilkép webcíme</label>
                <input class="form-input" id="prof-picture" type="text" value="${escapeHtml(user.picture || '')}" placeholder="https://..." />
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn-secondary" type="button" id="modal-cancel">Bezárás</button>
              <button class="btn-primary" type="submit" id="btn-save-profile">Profil mentése</button>
            </div>
          </form>
        </div>

        <div class="profile-tab-pane" id="tab-pane-password" style="display: none;">
          <form id="form-change-password">
            <div class="modal-body">
              <div class="form-group">
                <label class="form-label" for="chg-current-pass">Jelenlegi jelszó</label>
                <input class="form-input" id="chg-current-pass" type="password" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="chg-new-pass">Új jelszó</label>
                <input class="form-input" id="chg-new-pass" type="password" required />
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn-secondary" type="button" id="btn-cancel-pass">Bezárás</button>
              <button class="btn-primary" type="submit" id="btn-submit-pass">Jelszó módosítása</button>
            </div>
          </form>
        </div>

        <div class="profile-tab-pane" id="tab-pane-danger" style="display: none;">
          <div class="modal-body">
            <div class="trip-delete-confirm-box" style="margin-top: 0;">
              <div class="delete-confirm-text" style="margin-bottom: 12px;">
                A fiók törlése végleges. Minden hozzád rendelt utazási jogosultság és profiladat elvész az adatbázisból.
              </div>
              <div class="delete-confirm-actions">
                <button class="btn-primary" type="button" id="btn-confirm-delete-account" style="background-color: var(--color-danger);">
                  Fiók végleges törlése
                </button>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-secondary" type="button" id="btn-cancel-danger">Bezárás</button>
          </div>
        </div>
      </div>
    `;

    const tabBtns = modalOverlay.querySelectorAll('.profile-tab-btn');
    const panes = {
      details: modalOverlay.querySelector('#tab-pane-details'),
      password: modalOverlay.querySelector('#tab-pane-password'),
      danger: modalOverlay.querySelector('#tab-pane-danger')
    };

    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        Object.entries(panes).forEach(([k, el]) => {
          if (el) el.style.display = k === target ? 'block' : 'none';
        });
      });
    });

    modalOverlay.querySelector('#btn-cancel-pass').addEventListener('click', closeModal);
    modalOverlay.querySelector('#btn-cancel-danger').addEventListener('click', closeModal);

    modalOverlay.querySelector('#form-profile-update').addEventListener('submit', async e => {
      e.preventDefault();
      const birthDate = modalOverlay.querySelector('#prof-birth').value;
      if (!birthDate) {
        showToast('A születési dátum megadása kötelező.');
        return;
      }
      if (calculateExactAge(birthDate) < 13) {
        showToast('A fiók használatához legalább 13 évesnek kell lenned.');
        return;
      }
      const saveBtn = modalOverlay.querySelector('#btn-save-profile');
      saveBtn.disabled = true;
      try {
        await store.updateUserProfile({
          username: modalOverlay.querySelector('#prof-username').value,
          email: modalOverlay.querySelector('#prof-email').value,
          birthDate,
          picture: modalOverlay.querySelector('#prof-picture').value
        });
        showToast('Profil sikeresen frissítve.');
        closeModal();
      } catch (err) {
        showToast(err.message || 'Nem sikerült frissíteni a profilt.');
        saveBtn.disabled = false;
      }
    });

    modalOverlay.querySelector('#form-change-password').addEventListener('submit', async e => {
      e.preventDefault();
      const submitBtn = modalOverlay.querySelector('#btn-submit-pass');
      const currentPass = modalOverlay.querySelector('#chg-current-pass').value;
      const newPass = modalOverlay.querySelector('#chg-new-pass').value;
      submitBtn.disabled = true;
      try {
        await authService.changePassword(currentPass, newPass);
        showToast('Jelszó sikeresen módosítva.');
        closeModal();
      } catch (err) {
        showToast(err.message || 'Nem sikerült módosítani a jelszót.');
        submitBtn.disabled = false;
      }
    });

    modalOverlay.querySelector('#btn-confirm-delete-account').addEventListener('click', async e => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        await authService.deleteAccount();
        store.handleLogout();
        closeModal();
        showToast('A fiókod véglegesen törölve lett.');
      } catch (err) {
        showToast(err.message || 'Nem sikerült törölni a fiókot.');
        btn.disabled = false;
      }
    });
  }

  const closeBtn = modalOverlay.querySelector('#modal-close');
  if (closeBtn) closeBtn.addEventListener('click', closeModal);

  const cancelBtn = modalOverlay.querySelector('#modal-cancel');
  if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

  modalOverlay.classList.add('active');
}
