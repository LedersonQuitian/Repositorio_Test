/**
 * screens/users.js - Administracion de usuarios y roles
 */

import { api } from '../api.js?v=20260612-17';
import { initLayout } from '../layout.js?v=20260612-17';

function renderRolesBadges(roleIds = [], roles = []) {
  const labels = roleIds
    .map(roleId => roles.find(role => role.id === roleId)?.name || roleId)
    .filter(Boolean);

  if (labels.length === 0) {
    return '<span class="text-muted">Sin roles</span>';
  }

  return labels.map(label => `<span class="badge text-bg-light border me-1">${label}</span>`).join('');
}

function parseRoleIds(value = '', validRoleIds = []) {
  return [...new Set(
    String(value || '')
      .split(',')
      .map(item => item.trim())
      .filter(item => validRoleIds.includes(item))
  )];
}

export async function renderUsers() {
  const layout = await initLayout({ screenCode: 'users', pageTitle: 'Administracion de Usuarios' });
  const contentEl = layout.getContentElement();

  const roles = api.getRoles();

  function loadUsers() {
    return api.getUsers();
  }

  function render() {
    const users = loadUsers();

    contentEl.innerHTML = `
      <div class="row g-4">
        <div class="col-12">
          <div id="users-alert"></div>
        </div>

        <div class="col-12">
          <div class="card">
            <div class="card-header">
              <h6 class="mb-0">Crear Usuario</h6>
            </div>
            <div class="card-body">
              <form id="create-user-form" class="row g-3">
                <div class="col-md-3">
                  <label class="form-label">Username</label>
                  <input class="form-control" id="u-username" required>
                </div>
                <div class="col-md-3">
                  <label class="form-label">Contrasena</label>
                  <input type="password" class="form-control" id="u-password" required>
                </div>
                <div class="col-md-3">
                  <label class="form-label">Nombre visible</label>
                  <input class="form-control" id="u-displayName" required>
                </div>
                <div class="col-md-3">
                  <label class="form-label">Email</label>
                  <input type="email" class="form-control" id="u-email">
                </div>
                <div class="col-12">
                  <label class="form-label">Roles</label>
                  <div class="border rounded p-2">
                    ${roles.map(role => `
                      <div class="form-check form-check-inline">
                        <input class="form-check-input u-role" type="checkbox" id="role-${role.id}" value="${role.id}">
                        <label class="form-check-label" for="role-${role.id}">${role.name} <small class="text-muted">(${role.id})</small></label>
                      </div>
                    `).join('')}
                  </div>
                </div>
                <div class="col-12">
                  <button class="btn btn-primary" type="submit">Crear usuario</button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div class="col-12">
          <div class="card">
            <div class="card-header d-flex justify-content-between align-items-center">
              <h6 class="mb-0">Usuarios Registrados</h6>
              <small class="text-muted">${users.length} usuario(s)</small>
            </div>
            <div class="table-responsive">
              <table class="table table-sm table-hover mb-0">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Username</th>
                    <th>Nombre</th>
                    <th>Email</th>
                    <th>Roles</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  ${users.map(user => `
                    <tr>
                      <td>${user.id}</td>
                      <td>${user.username}</td>
                      <td>${user.displayName}</td>
                      <td>${user.email || '-'}</td>
                      <td>${renderRolesBadges(user.roles, roles)}</td>
                      <td>${user.active ? '<span class="badge text-bg-success">Activo</span>' : '<span class="badge text-bg-secondary">Inactivo</span>'}</td>
                      <td class="text-nowrap">
                        <button class="btn btn-sm btn-outline-primary btn-edit-user" data-user-id="${user.id}">Editar</button>
                        ${user.active ? `<button class="btn btn-sm btn-outline-danger btn-disable-user" data-user-id="${user.id}">Desactivar</button>` : ''}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    const alertEl = document.getElementById('users-alert');
    const showAlert = (message, type = 'success') => {
      alertEl.innerHTML = `<div class="alert alert-${type}" role="alert">${message}</div>`;
    };

    document.getElementById('create-user-form').addEventListener('submit', event => {
      event.preventDefault();

      const roleIds = Array.from(document.querySelectorAll('.u-role:checked')).map(item => item.value);

      try {
        api.createUser({
          username: document.getElementById('u-username').value,
          password: document.getElementById('u-password').value,
          displayName: document.getElementById('u-displayName').value,
          email: document.getElementById('u-email').value,
          roles: roleIds
        });
        showAlert('Usuario creado correctamente.');
        render();
      } catch (error) {
        showAlert(error.message, 'danger');
      }
    });

    document.querySelectorAll('.btn-edit-user').forEach(button => {
      button.addEventListener('click', () => {
        const userId = button.dataset.userId;
        const user = users.find(item => item.id === userId);
        if (!user) {
          return;
        }

        const newName = prompt('Nuevo nombre visible:', user.displayName);
        if (newName === null) {
          return;
        }
        const newEmail = prompt('Nuevo email:', user.email || '');
        if (newEmail === null) {
          return;
        }

        const currentRoles = (user.roles || []).join(', ');
        const roleHint = roles.map(role => `${role.id}=${role.name}`).join(' | ');
        const roleInput = prompt(`Roles separados por coma. Opciones: ${roleHint}`, currentRoles);
        if (roleInput === null) {
          return;
        }

        const nextRoles = parseRoleIds(roleInput, roles.map(role => role.id));

        try {
          api.updateUser(userId, {
            displayName: String(newName || '').trim(),
            email: String(newEmail || '').trim(),
            roles: nextRoles
          });
          showAlert('Usuario actualizado.');
          render();
        } catch (error) {
          showAlert(error.message, 'danger');
        }
      });
    });

    document.querySelectorAll('.btn-disable-user').forEach(button => {
      button.addEventListener('click', () => {
        const userId = button.dataset.userId;
        if (!confirm('Deseas desactivar este usuario?')) {
          return;
        }

        try {
          api.disableUser(userId);
          showAlert('Usuario desactivado.');
          render();
        } catch (error) {
          showAlert(error.message, 'danger');
        }
      });
    });
  }

  render();
}
