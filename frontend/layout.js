/**
 * layout.js - Shell visual compartido entre todas las pantallas
 * 
 * Renderiza header, sidebar y navegación.
 */

import { api } from './api.js?v=20260612-17';

export async function initLayout(options = {}) {
  const { screenCode = 'home', pageTitle = 'Producto Maestro', productId = null } = options;
  const currentUser = api.getCurrentUser();

  const adminLinks = [];
  if (api.can('product.create')) {
    adminLinks.push(`<a class="nav-link ${screenCode === 'create-product' ? 'active' : ''}" href="#/create-product">Crear Producto</a>`);
  }
  if (api.can('categories.manage')) {
    adminLinks.push(`<a class="nav-link ${screenCode === 'categories' ? 'active' : ''}" href="#/categories">Admin. de Categorías</a>`);
  }
  if (api.can('attributes.manage')) {
    adminLinks.push(`<a class="nav-link ${screenCode === 'attributes' ? 'active' : ''}" href="#/attributes">Admin. de Atributos</a>`);
  }
  if (api.can('sku-attributes.manage')) {
    adminLinks.push(`<a class="nav-link ${screenCode === 'sku-attributes' ? 'active' : ''}" href="#/sku-attributes">Atributos de SKUs</a>`);
  }
  if (api.can('users.manage')) {
    adminLinks.push(`<a class="nav-link ${screenCode === 'users' ? 'active' : ''}" href="#/users">Admin. de Usuarios</a>`);
  }

  const showAdminSection = adminLinks.length > 0 && screenCode !== 'detail' && screenCode !== 'admin';

  // Actualizar título
  document.title = pageTitle + ' | Producto Maestro';

  // Render shell
  const html = `
    <div class="d-flex" id="app-container" style="min-height: 100vh;">
      <!-- Sidebar -->
      <nav class="navbar navbar-dark bg-dark" style="width: 280px; min-height: 100vh;">
        <div class="container-fluid flex-column align-items-start">
          <a class="navbar-brand mb-4 mt-2" href="#/">
            <strong>📦 Producto Maestro</strong>
          </a>
          <div class="nav flex-column w-100" id="sidebar-nav">
            <a class="nav-link ${screenCode === 'catalog' ? 'active' : ''}" href="#/catalog">
              Catálogo
            </a>
            
            <!-- Mostrar "Volver" solo cuando estés en Detalle o Admin editando un producto -->
            ${screenCode === 'detail' ? `
              <a class="nav-link active" href="#/catalog">
                ← Volver
              </a>
            ` : ''}
            ${screenCode === 'admin' ? `
              <a class="nav-link active" href="#/detail/${productId}">
                ← Volver
              </a>
            ` : ''}
            
            <!-- Administración (solo si no estás en Detalle o Admin de productos) -->
            ${showAdminSection ? `
              <hr class="my-2 border-secondary">
              <small class="text-muted d-block mb-2">Administración:</small>
              ${adminLinks.join('')}
            ` : ''}
            <hr class="my-2 border-secondary">
            <small class="text-muted d-block mb-2">Estado:</small>
            <small id="app-status" class="text-warning">Cargando...</small>
          </div>
        </div>
      </nav>

      <!-- Main Content -->
      <div class="flex-fill d-flex flex-column">
        <!-- Header -->
        <header class="bg-primary text-white py-3 px-4 border-bottom">
          <div class="d-flex justify-content-between align-items-center">
            <h1 class="h5 mb-0" id="page-title">${pageTitle}</h1>
            <div class="d-flex align-items-center gap-2">
              <small class="text-white-50">${currentUser ? `${currentUser.displayName} (${currentUser.username})` : ''}</small>
              ${api.can('categories.manage') ? `
                <button class="btn btn-sm btn-outline-light" id="reset-seed-btn" title="Restaurar datos de ejemplo">
                  Reset Seed
                </button>
              ` : ''}
              <button class="btn btn-sm btn-light" id="logout-btn" title="Cerrar sesión">
                Salir
              </button>
            </div>
          </div>
        </header>

        <!-- Content Area -->
        <main class="flex-fill overflow-auto bg-light p-4" id="app-content">
          <!-- Aquí se renderizan las pantallas -->
        </main>
      </div>
    </div>
  `;

  // Insertar en el body
  document.body.innerHTML = html;

  // Styles adicionales
  const style = document.createElement('style');
  style.textContent = `
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    }
    #app-container {
      background: #f5f5f5;
    }
    .navbar {
      box-shadow: 2px 0 5px rgba(0,0,0,0.1);
    }
    .nav-link {
      color: rgba(255,255,255,0.7);
      text-decoration: none;
      margin-bottom: 0.5rem;
      border-radius: 4px;
      padding: 0.5rem;
    }
    .nav-link:hover {
      color: white;
      background: rgba(255,255,255,0.1);
    }
    .nav-link.active {
      color: white;
      background: #0d6efd;
    }
    main {
      overflow-y: auto;
    }
  `;
  document.head.appendChild(style);

  // Setup reset button
  const resetSeedButton = document.getElementById('reset-seed-btn');
  if (resetSeedButton) {
    resetSeedButton.addEventListener('click', async () => {
      if (confirm('¿Restaurar datos a ejemplo original?')) {
        await api.resetToSeed();
        alert('Datos restaurados. Recargando...');
        window.location.reload();
      }
    });
  }

  document.getElementById('logout-btn').addEventListener('click', () => {
    api.logout();
    window.location.hash = '#/login';
  });

  // Actualizar status
  document.getElementById('app-status').textContent = 'Listo ✓';

  return {
    getContentElement: () => document.getElementById('app-content'),
    updatePageTitle: (title) => {
      document.getElementById('page-title').textContent = title;
    },
    setStatus: (text) => {
      document.getElementById('app-status').textContent = text;
    }
  };
}
