/**
 * screens/login.js - Inicio de sesión para el prototipo
 */

import { api } from '../api.js?v=20260612-17';

export async function renderLogin() {
  document.title = 'Iniciar Sesion | Producto Maestro';

  document.body.innerHTML = `
    <div class="container py-5">
      <div class="row justify-content-center">
        <div class="col-md-6 col-lg-5">
          <div class="card shadow-sm">
            <div class="card-header bg-primary text-white">
              <h5 class="mb-0">Acceso a Producto Maestro</h5>
            </div>
            <div class="card-body">
              <div id="login-alert"></div>
              <form id="login-form" class="row g-3">
                <div class="col-12">
                  <label class="form-label">Usuario</label>
                  <input type="text" class="form-control" id="login-username" required autocomplete="username">
                </div>
                <div class="col-12">
                  <label class="form-label">Contrasena</label>
                  <input type="password" class="form-control" id="login-password" required autocomplete="current-password">
                </div>
                <div class="col-12 d-grid">
                  <button type="submit" class="btn btn-primary">Entrar</button>
                </div>
              </form>
              <hr>
              <small class="text-muted d-block">Usuarios demo:</small>
              <small class="text-muted d-block">admin / admin123</small>
              <small class="text-muted d-block">editor / editor123</small>
              <small class="text-muted d-block">viewer / viewer123</small>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const alertEl = document.getElementById('login-alert');
  const form = document.getElementById('login-form');

  form.addEventListener('submit', event => {
    event.preventDefault();
    alertEl.innerHTML = '';

    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;

    try {
      api.login(username, password);
      window.location.hash = '#/catalog';
    } catch (error) {
      alertEl.innerHTML = `
        <div class="alert alert-danger" role="alert">
          ${error.message}
        </div>
      `;
    }
  });
}
