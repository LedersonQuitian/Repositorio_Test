/**
 * screens/attributes.js - Administración de opciones de atributos
 * 
 * Permite gestionar las opciones maestras de cada atributo
 * (materiales, sectores, aplicaciones, tipos de productos)
 */

import { api } from '../api.js?v=20260612-17';
import { initLayout } from '../layout.js?v=20260612-17';

const ATTRIBUTE_GROUPS = {
  business: { label: 'Comerciales y Segmentación' },
  identification: { label: 'Identificación' },
  technical: { label: 'Técnicos' }
};

const ATTRIBUTES = {
  materials: { label: 'Materiales', key: 'materials', group: 'business' },
  sectors: { label: 'Sectores', key: 'sectors', group: 'business' },
  applications: { label: 'Aplicaciones', key: 'applications', group: 'business' },
  productTypes: { label: 'Tipos de Productos', key: 'productTypes', group: 'identification' },
  shapes: { label: 'Formas', key: 'shapes', group: 'technical' },
  dimensionUnits: { label: 'Unidades de Medida (Dimensiones)', key: 'dimensionUnits', group: 'technical' },
  weightUnits: { label: 'Unidades de Medida (Peso)', key: 'weightUnits', group: 'technical' }
};

export async function renderAttributes() {
  const layout = await initLayout({ screenCode: 'attributes', pageTitle: 'Administración de Atributos' });
  const contentEl = layout.getContentElement();

  let selectedAttribute = 'materials';
  let selectedGroup = 'all';
  let optionSearchTerm = '';
  const catalogOptions = api.getCatalogOptions();

  contentEl.innerHTML = `
    <div class="row g-4">
      <!-- Selector de atributo -->
      <div class="col-12">
        <div class="card">
          <div class="card-header">
            <h5 class="mb-0">Selecciona un atributo para administrar</h5>
          </div>
          <div class="card-body">
            <div class="row g-2 mb-3">
              <div class="col-md-5">
                <input type="text" class="form-control" id="attribute-search-input" placeholder="Buscar atributo...">
              </div>
              <div class="col-md-4">
                <select class="form-select" id="attribute-group-filter">
                  <option value="all">Todos los grupos</option>
                  ${Object.entries(ATTRIBUTE_GROUPS).map(([key, group]) => `<option value="${key}">${group.label}</option>`).join('')}
                </select>
              </div>
            </div>
              <small class="text-muted d-none" id="attribute-search-empty">No se encontraron atributos con ese criterio.</small>
            <div id="attribute-selector">
              ${Object.entries(ATTRIBUTE_GROUPS).map(([groupKey, group]) => {
                const entries = Object.entries(ATTRIBUTES).filter(([, attr]) => attr.group === groupKey);
                return `
                  <div class="mb-2 attribute-group-block" data-group="${groupKey}">
                    <small class="text-muted d-block mb-1">${group.label}</small>
                    <div class="btn-group" role="group">
                      ${entries.map(([key, attr]) => `
                        <span class="attribute-filter-item" data-group="${attr.group}" data-search="${(attr.label + ' ' + attr.key + ' ' + group.label).toLowerCase()}">
                          <input type="radio" class="btn-check" name="attribute" id="attr-${key}" value="${key}" ${key === 'materials' ? 'checked' : ''}>
                          <label class="btn btn-outline-primary" for="attr-${key}">${attr.label}</label>
                        </span>
                      `).join('')}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      </div>

      <!-- Editor de opciones -->
      <div class="col-12">
        <div id="alert-container"></div>
        <div class="card">
          <div class="card-header d-flex justify-content-between align-items-center">
            <h5 class="mb-0" id="attribute-title">Materiales</h5>
            <div class="d-flex gap-2">
              <button class="btn btn-sm btn-outline-secondary d-none" id="apply-prefixes-btn">
                Aplicar prefijos a existentes
              </button>
              <input type="text" class="form-control form-control-sm" id="option-search-input" placeholder="Buscar opción..." style="min-width: 220px;">
              <button class="btn btn-sm btn-success" id="add-option-btn">
                + Agregar opción
              </button>
            </div>
          </div>
          <div class="card-body">
            <div id="options-list" class="table-responsive">
              <table class="table table-sm table-hover">
                <thead class="table-light">
                  <tr>
                    <th style="width: 40%" id="col-1-header">Código/Valor</th>
                    <th style="width: 40%" id="col-2-header">Descripción/Etiqueta</th>
                    <th style="width: 20%" id="col-3-header">Acciones</th>
                  </tr>
                </thead>
                <tbody id="options-tbody">
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <!-- Modal para agregar/editar -->
      <div class="modal fade" id="option-modal" tabindex="-1">
        <div class="modal-dialog">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title" id="modal-title">Agregar opción</h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body">
              <form id="option-form" class="row g-3">
                <div class="col-12">
                  <label class="form-label">Código/Valor <span class="text-danger">*</span></label>
                  <input type="text" class="form-control" id="f-value" required placeholder="Ej: Bagazo">
                </div>
                <div class="col-12">
                  <label class="form-label">Descripción/Etiqueta <span class="text-danger">*</span></label>
                  <input type="text" class="form-control" id="f-label" required placeholder="Ej: Bagazo de caña">
                </div>
              </form>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
              <button type="button" class="btn btn-primary" id="save-option-btn">Guardar</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const alertContainer = document.getElementById('alert-container');
  const optionsListEl = document.getElementById('options-tbody');
  const attributeTitleEl = document.getElementById('attribute-title');
  const attributeSelectorEl = document.getElementById('attribute-selector');
  const attributeSearchInputEl = document.getElementById('attribute-search-input');
  const attributeGroupFilterEl = document.getElementById('attribute-group-filter');
  const attributeSearchEmptyEl = document.getElementById('attribute-search-empty');
  const optionSearchInputEl = document.getElementById('option-search-input');
  const applyPrefixesBtnEl = document.getElementById('apply-prefixes-btn');
  const col1HeaderEl = document.getElementById('col-1-header');
  const col2HeaderEl = document.getElementById('col-2-header');
  const col3HeaderEl = document.getElementById('col-3-header');
  const addOptionBtnEl = document.getElementById('add-option-btn');
  const optionFormEl = document.getElementById('option-form');
  const fValueEl = document.getElementById('f-value');
  const fLabelEl = document.getElementById('f-label');
  const saveOptionBtnEl = document.getElementById('save-option-btn');
  
  let optionModalEl = null;
  
  // Inicializar modal después de que esté disponible en el DOM
  setTimeout(() => {
    const modalElement = document.getElementById('option-modal');
    if (modalElement && typeof bootstrap !== 'undefined') {
      optionModalEl = new bootstrap.Modal(modalElement);
    }
  }, 100);

  let isEditingMode = false;
  let editingOldValue = null;

  function showAlert(message, type = 'info') {
    alertContainer.innerHTML = `
      <div class="alert alert-${type} alert-dismissible" role="alert">
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
      </div>
    `;
  }

  function clearAlert() {
    alertContainer.innerHTML = '';
  }

  function filterAttributeSelector() {
    const term = (attributeSearchInputEl.value || '').trim().toLowerCase();
    selectedGroup = attributeGroupFilterEl.value || 'all';
    let visibleCount = 0;

    attributeSelectorEl.querySelectorAll('.attribute-filter-item').forEach(item => {
      const searchable = item.dataset.search || '';
      const itemGroup = item.dataset.group || '';
      const matchesTerm = term === '' || searchable.includes(term);
      const matchesGroup = selectedGroup === 'all' || itemGroup === selectedGroup;
      const isVisible = matchesTerm && matchesGroup;
      item.classList.toggle('d-none', !isVisible);
      if (isVisible) visibleCount += 1;
    });

    attributeSelectorEl.querySelectorAll('.attribute-group-block').forEach(groupBlock => {
      const anyVisibleInGroup = groupBlock.querySelector('.attribute-filter-item:not(.d-none)');
      groupBlock.classList.toggle('d-none', !anyVisibleInGroup);
    });

    attributeSearchEmptyEl.classList.toggle('d-none', visibleCount > 0);
  }

  function renderOptions() {
    const isProductTypes = selectedAttribute === 'productTypes';
    const canApplyPrefixes = api.can('users.manage');
    const selectedAttrMeta = ATTRIBUTES[selectedAttribute];
    const selectedGroupLabel = ATTRIBUTE_GROUPS[selectedAttrMeta.group]?.label || 'Sin grupo';
    attributeTitleEl.textContent = isProductTypes
      ? `Tipos de Productos y Prefijos - ${selectedGroupLabel}`
      : `${selectedAttrMeta.label} - ${selectedGroupLabel}`;
    addOptionBtnEl.textContent = isProductTypes ? '+ Agregar tipo de producto' : '+ Agregar opción';
    optionSearchInputEl.placeholder = isProductTypes ? 'Buscar tipo o prefijo...' : 'Buscar opción...';
    applyPrefixesBtnEl.classList.toggle('d-none', !isProductTypes || !canApplyPrefixes);

    const allOptions = catalogOptions[selectedAttribute] || [];
    const term = optionSearchTerm.trim().toLowerCase();

    if (isProductTypes) {
      col1HeaderEl.textContent = 'Tipo de producto';
      col2HeaderEl.textContent = 'Prefijo / Próximo ID';
      col3HeaderEl.textContent = 'Acciones';

      const prefixConfig = api.getProductIdPrefixes();
      const rows = allOptions.filter(option => {
        const assignedPrefix = prefixConfig.byProductType[option.value] || prefixConfig.availablePrefixes[0] || '';
        if (!term) return true;
        return String(option.value || '').toLowerCase().includes(term) ||
          String(option.label || '').toLowerCase().includes(term) ||
          String(assignedPrefix || '').toLowerCase().includes(term);
      });

      if (allOptions.length === 0) {
        optionsListEl.innerHTML = `
          <tr>
            <td colspan="3" class="text-center text-muted py-3">
              No hay tipos de producto definidos. <a href="#" id="add-first-link">Agrega uno</a>.
            </td>
          </tr>
        `;
        const addFirstLink = document.getElementById('add-first-link');
        if (addFirstLink) {
          addFirstLink.addEventListener('click', e => {
            e.preventDefault();
            openAddModal();
          });
        }
        return;
      }

      if (rows.length === 0) {
        optionsListEl.innerHTML = `
          <tr>
            <td colspan="3" class="text-center text-muted py-3">
              No se encontraron tipos para "${optionSearchTerm}". <a href="#" id="clear-option-search-link">Limpiar búsqueda</a>.
            </td>
          </tr>
        `;
        const clearLink = document.getElementById('clear-option-search-link');
        if (clearLink) {
          clearLink.addEventListener('click', e => {
            e.preventDefault();
            optionSearchTerm = '';
            optionSearchInputEl.value = '';
            renderOptions();
          });
        }
        return;
      }

      optionsListEl.innerHTML = rows.map(option => {
        const assignedPrefix = prefixConfig.byProductType[option.value] || prefixConfig.availablePrefixes[0] || '';
        const nextId = assignedPrefix ? api.previewNextProductId(option.value, assignedPrefix) : '-';
        return `
          <tr>
            <td>
              <strong>${option.value}</strong>
              <div class="small text-muted">${option.label}</div>
            </td>
            <td>
              <div class="d-flex gap-2 align-items-center mb-1">
                <select class="form-select form-select-sm product-type-prefix-select" data-product-type="${option.value}" style="max-width: 130px;">
                  ${prefixConfig.availablePrefixes.map(prefix => `<option value="${prefix}" ${assignedPrefix === prefix ? 'selected' : ''}>${prefix}</option>`).join('')}
                </select>
                <button class="btn btn-sm btn-outline-secondary add-and-assign-prefix-btn" data-product-type="${option.value}">Nuevo prefijo</button>
              </div>
              <small class="text-muted">Próximo ID: <code>${nextId}</code></small>
            </td>
            <td>
              <button class="btn btn-sm btn-outline-secondary edit-option-btn" data-value="${option.value}">Editar</button>
              <button class="btn btn-sm btn-outline-danger delete-option-btn" data-value="${option.value}">Eliminar</button>
            </td>
          </tr>
        `;
      }).join('');

      optionsListEl.querySelectorAll('.product-type-prefix-select').forEach(select => {
        select.addEventListener('change', () => {
          try {
            api.setProductTypePrefix(select.dataset.productType, select.value);
            showAlert('Prefijo por tipo actualizado.', 'success');
            renderOptions();
          } catch (error) {
            showAlert(`Error: ${error.message}`, 'danger');
            renderOptions();
          }
        });
      });

      optionsListEl.querySelectorAll('.add-and-assign-prefix-btn').forEach(button => {
        button.addEventListener('click', () => {
          const productType = button.dataset.productType;
          const newPrefix = prompt('Nuevo prefijo (solo letras y números):');
          if (newPrefix === null) return;

          try {
            api.addAvailableProductIdPrefix(newPrefix);
          } catch (error) {
            // Si ya existe, intentamos solo asignar.
            if (!String(error.message || '').toLowerCase().includes('ya existe')) {
              showAlert(`Error: ${error.message}`, 'danger');
              return;
            }
          }

          try {
            api.setProductTypePrefix(productType, newPrefix);
            showAlert('Prefijo creado/asignado correctamente.', 'success');
            renderOptions();
          } catch (error) {
            showAlert(`Error: ${error.message}`, 'danger');
          }
        });
      });

      optionsListEl.querySelectorAll('.edit-option-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const value = btn.dataset.value;
          const option = rows.find(opt => opt.value === value);
          openEditModal(option);
        });
      });

      optionsListEl.querySelectorAll('.delete-option-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const value = btn.dataset.value;
          if (confirm(`¿Eliminar "${value}"?`)) {
            deleteOption(value);
          }
        });
      });

      return;
    }

    col1HeaderEl.textContent = 'Código/Valor';
    col2HeaderEl.textContent = 'Descripción/Etiqueta';
    col3HeaderEl.textContent = 'Acciones';

    const options = term
      ? allOptions.filter(option =>
          String(option.value || '').toLowerCase().includes(term) ||
          String(option.label || '').toLowerCase().includes(term)
        )
      : allOptions;
    
    if (allOptions.length === 0) {
      optionsListEl.innerHTML = `
        <tr>
          <td colspan="3" class="text-center text-muted py-3">
            No hay opciones definidas. <a href="#" id="add-first-link">Agrega una</a>.
          </td>
        </tr>
      `;
      document.getElementById('add-first-link').addEventListener('click', (e) => {
        e.preventDefault();
        openAddModal();
      });
      return;
    }

    if (options.length === 0) {
      optionsListEl.innerHTML = `
        <tr>
          <td colspan="3" class="text-center text-muted py-3">
            No se encontraron opciones para "${optionSearchTerm}". <a href="#" id="clear-option-search-link">Limpiar búsqueda</a>.
          </td>
        </tr>
      `;
      const clearLink = document.getElementById('clear-option-search-link');
      if (clearLink) {
        clearLink.addEventListener('click', (e) => {
          e.preventDefault();
          optionSearchTerm = '';
          optionSearchInputEl.value = '';
          renderOptions();
        });
      }
      return;
    }

    optionsListEl.innerHTML = options.map(option => `
      <tr>
        <td><strong>${option.value}</strong></td>
        <td>${option.label}</td>
        <td>
          <button class="btn btn-sm btn-outline-secondary edit-option-btn" data-value="${option.value}">
            Editar
          </button>
          <button class="btn btn-sm btn-outline-danger delete-option-btn" data-value="${option.value}">
            Eliminar
          </button>
        </td>
      </tr>
    `).join('');

    // Listeners para editar
    optionsListEl.querySelectorAll('.edit-option-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const value = btn.dataset.value;
        const option = options.find(opt => opt.value === value);
        openEditModal(option);
      });
    });

    // Listeners para eliminar
    optionsListEl.querySelectorAll('.delete-option-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const value = btn.dataset.value;
        if (confirm(`¿Eliminar "${value}"?`)) {
          deleteOption(value);
        }
      });
    });
  }

  function openAddModal() {
    isEditingMode = false;
    editingOldValue = null;
    optionFormEl.reset();
    document.getElementById('modal-title').textContent = `Agregar opción a ${ATTRIBUTES[selectedAttribute].label}`;
    if (optionModalEl) optionModalEl.show();
  }

  function openEditModal(option) {
    isEditingMode = true;
    editingOldValue = option.value;
    fValueEl.value = option.value;
    fLabelEl.value = option.label;
    document.getElementById('modal-title').textContent = `Editar opción`;
    if (optionModalEl) optionModalEl.show();
  }

  async function saveOption() {
    const value = fValueEl.value.trim();
    const label = fLabelEl.value.trim();

    if (!value || !label) {
      showAlert('Completa todos los campos', 'warning');
      return;
    }

    try {
      if (isEditingMode) {
        api.updateAttributeOption(selectedAttribute, editingOldValue, { value, label });
        showAlert(`Opción actualizada correctamente`, 'success');
      } else {
        api.addAttributeOption(selectedAttribute, { value, label });
        showAlert(`Opción agregada correctamente`, 'success');
      }

      // Recargar opciones
      const updatedOptions = api.getCatalogOptions();
      catalogOptions[selectedAttribute] = updatedOptions[selectedAttribute];
      renderOptions();
      if (optionModalEl) optionModalEl.hide();
      clearAlert();
    } catch (error) {
      showAlert(`Error: ${error.message}`, 'danger');
    }
  }

  async function deleteOption(value) {
    try {
      api.deleteAttributeOption(selectedAttribute, value);
      showAlert(`Opción eliminada correctamente`, 'success');

      // Recargar opciones
      const updatedOptions = api.getCatalogOptions();
      catalogOptions[selectedAttribute] = updatedOptions[selectedAttribute];
      renderOptions();
      clearAlert();
    } catch (error) {
      showAlert(`Error: ${error.message}`, 'danger');
    }
  }

  // Event listeners
  attributeSelectorEl.addEventListener('change', (e) => {
    if (e.target.type === 'radio') {
      selectedAttribute = e.target.value;
      attributeTitleEl.textContent = ATTRIBUTES[selectedAttribute].label;
      optionSearchTerm = '';
      optionSearchInputEl.value = '';
      renderOptions();
      clearAlert();
    }
  });

  attributeSearchInputEl.addEventListener('input', filterAttributeSelector);
  attributeGroupFilterEl.addEventListener('change', filterAttributeSelector);

  optionSearchInputEl.addEventListener('input', (e) => {
    optionSearchTerm = e.target.value || '';
    renderOptions();
  });

  applyPrefixesBtnEl.addEventListener('click', () => {
    if (!confirm('¿Aplicar la política de prefijos a productos existentes?')) {
      return;
    }

    try {
      const result = api.applyProductIdPrefixesToExistingProducts();
      showAlert(`Normalización aplicada: ${result.changed} de ${result.total} productos actualizados.`, 'success');
      renderOptions();
    } catch (error) {
      showAlert(`Error: ${error.message}`, 'danger');
    }
  });

  addOptionBtnEl.addEventListener('click', openAddModal);

  saveOptionBtnEl.addEventListener('click', saveOption);

  optionFormEl.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveOption();
    }
  });

  // Renderizar inicial
  filterAttributeSelector();
  renderOptions();
}
