/**
 * repository.js - Abstracción de localStorage
 * 
 * Carga datos iniciales desde JSON y persiste cambios del usuario en localStorage.
 */

const STORAGE_KEY = 'product-master-prototype:state';
const SCHEMA_VERSION = '1.0';
console.log('aqui estuvo Sebastián');

let cachedState = null;

const DEFAULT_ROLES = [
  { id: 'role-admin', name: 'Administrador', permissions: ['*'] },
  {
    id: 'role-editor',
    name: 'Editor',
    permissions: [
      'catalog.view',
      'product.view',
      'product.create',
      'product.edit',
      'attributes.manage',
      'categories.manage',
      'prefixes.manage',
      'sku-attributes.manage'
    ]
  },
  { id: 'role-viewer', name: 'Consulta', permissions: ['catalog.view', 'product.view'] }
];

const DEFAULT_USERS = [
  {
    id: 'USR-001',
    username: 'admin',
    password: 'admin123',
    displayName: 'Admin Principal',
    email: 'admin@demo.local',
    active: true,
    roles: ['role-admin'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'USR-002',
    username: 'editor',
    password: 'editor123',
    displayName: 'Editor Demo',
    email: 'editor@demo.local',
    active: true,
    roles: ['role-editor'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'USR-003',
    username: 'viewer',
    password: 'viewer123',
    displayName: 'Consulta Demo',
    email: 'viewer@demo.local',
    active: true,
    roles: ['role-viewer'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

function sanitizePrefix(prefix = '') {
  return String(prefix).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function normalizeProductIdPrefixes(prefixes = {}) {
  const availablePrefixes = [];
  const byProductType = {};

  (prefixes.availablePrefixes || []).forEach(prefix => {
    const safePrefix = sanitizePrefix(prefix);
    if (safePrefix && !availablePrefixes.includes(safePrefix)) {
      availablePrefixes.push(safePrefix);
    }
  });

  const legacyDefault = sanitizePrefix(prefixes.defaultPrefix || '');
  if (legacyDefault && !availablePrefixes.includes(legacyDefault)) {
    availablePrefixes.push(legacyDefault);
  }

  Object.entries(prefixes.byProductType || {}).forEach(([productType, prefix]) => {
    const safeType = String(productType || '').trim();
    const safePrefix = sanitizePrefix(prefix);
    if (!safeType || !safePrefix) return;
    if (!availablePrefixes.includes(safePrefix)) {
      availablePrefixes.push(safePrefix);
    }
    byProductType[safeType] = safePrefix;
  });

  if (availablePrefixes.length === 0) {
    availablePrefixes.push('PM');
  }

  return { availablePrefixes, byProductType };
}

function mergeProductIdPrefixes(seedPrefixes = {}, storedPrefixes = {}) {
  const seedNormalized = normalizeProductIdPrefixes(seedPrefixes);
  const storedNormalized = normalizeProductIdPrefixes(storedPrefixes);

  const availablePrefixes = [...seedNormalized.availablePrefixes];
  storedNormalized.availablePrefixes.forEach(prefix => {
    if (!availablePrefixes.includes(prefix)) {
      availablePrefixes.push(prefix);
    }
  });

  const byProductType = {
    ...seedNormalized.byProductType,
    ...storedNormalized.byProductType
  };

  Object.values(byProductType).forEach(prefix => {
    if (!availablePrefixes.includes(prefix)) {
      availablePrefixes.push(prefix);
    }
  });

  return {
    availablePrefixes,
    byProductType
  };
}

function sanitizeUsername(value = '') {
  return String(value).trim().toLowerCase();
}

function normalizeRole(role) {
  return {
    id: String(role?.id || '').trim(),
    name: String(role?.name || '').trim(),
    permissions: [...new Set((role?.permissions || []).map(item => String(item || '').trim()).filter(Boolean))]
  };
}

function normalizeUser(user, validRoleIds = []) {
  const now = new Date().toISOString();
  const roles = [...new Set((user?.roles || []).filter(roleId => validRoleIds.includes(roleId)))];
  return {
    id: String(user?.id || '').trim(),
    username: sanitizeUsername(user?.username),
    password: String(user?.password || '').trim(),
    displayName: String(user?.displayName || '').trim(),
    email: String(user?.email || '').trim(),
    active: user?.active !== false,
    roles,
    createdAt: String(user?.createdAt || now),
    updatedAt: String(user?.updatedAt || now)
  };
}

function buildSecurityState(seedSecurity = {}, storedSecurity = {}) {
  const seedRoles = (seedSecurity.roles || DEFAULT_ROLES)
    .map(normalizeRole)
    .filter(role => role.id && role.name);
  const storedRoles = (storedSecurity.roles || [])
    .map(normalizeRole)
    .filter(role => role.id && role.name);
  const mergedRoles = new Map(seedRoles.map(role => [role.id, role]));
  storedRoles.forEach(role => mergedRoles.set(role.id, role));
  const roles = [...mergedRoles.values()];
  const validRoleIds = roles.map(role => role.id);

  const seedUsers = (seedSecurity.users || DEFAULT_USERS)
    .map(user => normalizeUser(user, validRoleIds))
    .filter(user => user.id && user.username && user.password);
  const storedUsers = (storedSecurity.users || [])
    .map(user => normalizeUser(user, validRoleIds))
    .filter(user => user.id && user.username && user.password);
  const mergedUsers = new Map(seedUsers.map(user => [user.id, user]));
  storedUsers.forEach(user => mergedUsers.set(user.id, user));
  const users = [...mergedUsers.values()];

  const currentUserId = String(storedSecurity.session?.currentUserId || '').trim();
  const hasValidSession = users.some(user => user.id === currentUserId && user.active);

  return {
    roles,
    users,
    session: {
      currentUserId: hasValidSession ? currentUserId : null,
      issuedAt: hasValidSession ? String(storedSecurity.session?.issuedAt || new Date().toISOString()) : null
    }
  };
}

function getPrefixForProductType(productType = '', explicitPrefix = null) {
  const options = getCatalogOptions();
  const normalized = normalizeProductIdPrefixes(options.productIdPrefixes || {});
  const safeType = String(productType || '').trim();
  const safeExplicitPrefix = sanitizePrefix(explicitPrefix || '');

  if (safeExplicitPrefix && normalized.availablePrefixes.includes(safeExplicitPrefix)) {
    return safeExplicitPrefix;
  }

  const mappedPrefix = normalized.byProductType[safeType];
  if (mappedPrefix && normalized.availablePrefixes.includes(mappedPrefix)) {
    return mappedPrefix;
  }

  return normalized.availablePrefixes[0] || 'PM';
}

function getNextSequenceForPrefix(prefix) {
  const regex = new RegExp(`^${prefix}-(\\d+)$`);
  let max = 0;

  getProducts().forEach(product => {
    const match = regex.exec(product.id || '');
    if (!match) return;
    const value = Number.parseInt(match[1], 10);
    if (Number.isFinite(value) && value > max) {
      max = value;
    }
  });

  return max + 1;
}

function buildProductId(prefix, sequence) {
  return `${prefix}-${String(sequence).padStart(3, '0')}`;
}

function applyProductIdPrefixesInPlace() {
  const products = getProducts();
  const countersByPrefix = {};
  const usedIds = new Set();
  let changed = 0;

  products.forEach(product => {
    const productType = product?.managedAttributes?.productType;
    const prefix = getPrefixForProductType(productType);

    countersByPrefix[prefix] = (countersByPrefix[prefix] || 0) + 1;
    let nextId = buildProductId(prefix, countersByPrefix[prefix]);

    while (usedIds.has(nextId)) {
      countersByPrefix[prefix] += 1;
      nextId = buildProductId(prefix, countersByPrefix[prefix]);
    }

    usedIds.add(nextId);

    if (product.id !== nextId) {
      product.id = nextId;
      changed += 1;
    }
  });

  return changed;
}

/**
 * Carga datos desde JSON remoto (frontend/data/)
 */
async function loadSeedData() {
  try {
    const [skusRes, productsRes, optionsRes] = await Promise.all([
      fetch('/frontend/data/skus.json'),
      fetch('/frontend/data/product-masters.json'),
      fetch('/frontend/data/catalog-options.json')
    ]);

    if (!skusRes.ok || !productsRes.ok || !optionsRes.ok) {
      throw new Error('Error loading seed data');
    }

    const skus = await skusRes.json();
    const products = await productsRes.json();
    const options = await optionsRes.json();

    return { skus, products, options };
  } catch (error) {
    console.error('Failed to load seed data:', error);
    throw error;
  }
}

/**
 * Inicializa el estado desde localStorage o desde seed
 */
export async function initializeRepository() {
  // Cargar siempre los datos seed (para tener los atributos más actualizados)
  const seedData = await loadSeedData();

  // Verificar si hay datos persistidos
  const stored = localStorage.getItem(STORAGE_KEY);
  
  if (stored) {
    try {
      const storedState = JSON.parse(stored);
      
      // Hacer merge: usar datos guardados pero actualizar catalogOptions con los nuevos atributos
      cachedState = {
        version: SCHEMA_VERSION,
        skus: storedState.skus || seedData.skus,
        products: storedState.products || seedData.products,
        catalogOptions: {
          ...seedData.options,
          ...storedState.catalogOptions,
          productIdPrefixes: mergeProductIdPrefixes(
            seedData.options?.productIdPrefixes,
            storedState.catalogOptions?.productIdPrefixes
          )
        },
        security: buildSecurityState(seedData.options?.security, storedState.security),
        lastUpdated: new Date().toISOString()
      };

      const changed = applyProductIdPrefixesInPlace();
      if (changed > 0) {
        console.log(`Normalized ${changed} product IDs using configured prefixes`);
      }
      
      console.log('Loaded state from localStorage with updated catalog options');
      saveState();
      return cachedState;
    } catch (e) {
      console.warn('Failed to parse stored state, loading seed data instead');
    }
  }

  // Cargar desde seed
  cachedState = {
    version: SCHEMA_VERSION,
    skus: seedData.skus,
    products: seedData.products,
    catalogOptions: {
      ...seedData.options,
      productIdPrefixes: mergeProductIdPrefixes(seedData.options?.productIdPrefixes, {})
    },
    security: buildSecurityState(seedData.options?.security, {}),
    lastUpdated: new Date().toISOString()
  };

  const changed = applyProductIdPrefixesInPlace();
  if (changed > 0) {
    console.log(`Normalized ${changed} product IDs using configured prefixes`);
  }

  // Persistir
  saveState();
  console.log('Initialized from seed data');
  
  return cachedState;
}

/**
 * Obtiene el estado completo en caché
 */
export function getState() {
  if (!cachedState) {
    throw new Error('Repository not initialized. Call initializeRepository() first.');
  }
  return cachedState;
}

/**
 * Persiste el estado actual en localStorage
 */
function saveState() {
  if (cachedState) {
    cachedState.lastUpdated = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedState));
  }
}

/**
 * Obtiene todos los SKUs
 */
export function getSkus() {
  return getState().skus;
}

/**
 * Obtiene un SKU por ID
 */
export function getSkuById(id) {
  return getSkus().find(sku => sku.id === id);
}

/**
 * Obtiene un SKU por código
 */
export function getSkuByCode(code) {
  return getSkus().find(sku => sku.code === code);
}

/**
 * Actualiza los atributos de un SKU
 */
export function updateSkuAttributes(skuId, attributeUpdates) {
  const skus = getSkus();
  const sku = skus.find(s => s.id === skuId);
  
  if (!sku) {
    throw new Error(`SKU ${skuId} not found`);
  }
  
  sku.attributes = {
    ...sku.attributes,
    ...attributeUpdates
  };
  
  saveState();
  return sku;
}

/**
 * Obtiene todos los ProductMasters
 */
export function getProducts() {
  return getState().products;
}

/**
 * Obtiene un ProductMaster por ID
 */
export function getProductById(id) {
  return getProducts().find(p => p.id === id);
}

/**
 * Actualiza un ProductMaster
 */
export function updateProduct(id, updates) {
  const products = getProducts();
  const idx = products.findIndex(p => p.id === id);
  
  if (idx === -1) {
    throw new Error(`Product ${id} not found`);
  }

  // ID es inmutable una vez creado.
  const { id: _ignoredId, ...safeUpdates } = updates || {};
  products[idx] = { ...products[idx], ...safeUpdates, id: products[idx].id };
  saveState();
  
  return products[idx];
}

/**
 * Crea un nuevo ProductMaster
 */
export function createProduct(productData) {
  const products = getProducts();
  const productType = productData?.managedAttributes?.productType;
  const prefix = getPrefixForProductType(productType, productData?.idPrefix);
  const nextSequence = getNextSequenceForPrefix(prefix);
  
  const newProduct = {
    id: buildProductId(prefix, nextSequence),
    status: 'draft',
    ...productData
  };

  products.push(newProduct);
  saveState();

  return newProduct;
}

/**
 * Reasigna el ID de un producto existente usando un prefijo válido
 */
export function reassignProductIdPrefix(productId, prefix) {
  const products = getProducts();
  const product = products.find(item => item.id === productId);
  if (!product) {
    throw new Error(`Product ${productId} not found`);
  }

  const safePrefix = sanitizePrefix(prefix);
  if (!safePrefix) {
    throw new Error('Prefijo inválido. Usa solo letras y números.');
  }

  const current = getProductIdPrefixes();
  if (!current.availablePrefixes.includes(safePrefix)) {
    throw new Error(`El prefijo ${safePrefix} no existe en la lista administrable.`);
  }

  const sequence = getNextSequenceForPrefix(safePrefix);
  let nextId = buildProductId(safePrefix, sequence);
  let attempt = sequence;

  while (products.some(item => item.id === nextId && item !== product)) {
    attempt += 1;
    nextId = buildProductId(safePrefix, attempt);
  }

  if (product.id === nextId) {
    return product;
  }

  product.id = nextId;
  saveState();
  return product;
}

/**
 * Obtiene opciones de catálogo
 */
export function getCatalogOptions() {
  return getState().catalogOptions;
}

/**
 * Obtiene configuración de prefijos de ID por tipo de producto
 */
export function getProductIdPrefixes() {
  const options = getCatalogOptions();
  if (!options.productIdPrefixes) {
    options.productIdPrefixes = normalizeProductIdPrefixes({});
    saveState();
  }
  return normalizeProductIdPrefixes(options.productIdPrefixes);
}

/**
 * Asigna/actualiza prefijo para un tipo de producto
 */
export function setProductTypePrefix(productType, prefix) {
  const safeType = String(productType || '').trim();
  const safePrefix = sanitizePrefix(prefix);

  if (!safeType) {
    throw new Error('Tipo de producto requerido.');
  }
  if (!safePrefix) {
    throw new Error('Prefijo inválido. Usa solo letras y números.');
  }

  const options = getCatalogOptions();
  const current = getProductIdPrefixes();
  if (!current.availablePrefixes.includes(safePrefix)) {
    throw new Error(`El prefijo ${safePrefix} no existe en la lista administrable.`);
  }

  options.productIdPrefixes = {
    ...current,
    byProductType: {
      ...current.byProductType,
      [safeType]: safePrefix
    }
  };
  saveState();
  return options.productIdPrefixes;
}

/**
 * Elimina prefijo explícito para un tipo de producto
 */
export function removeProductTypePrefix(productType) {
  const safeType = String(productType || '').trim();
  if (!safeType) {
    throw new Error('Tipo de producto requerido.');
  }

  const options = getCatalogOptions();
  const current = getProductIdPrefixes();
  const nextByType = { ...current.byProductType };
  delete nextByType[safeType];

  options.productIdPrefixes = {
    ...current,
    byProductType: nextByType
  };
  saveState();
  return options.productIdPrefixes;
}

/**
 * Agrega prefijo a la lista administrable
 */
export function addAvailableProductIdPrefix(prefix) {
  const safePrefix = sanitizePrefix(prefix);
  if (!safePrefix) {
    throw new Error('Prefijo inválido. Usa solo letras y números.');
  }

  const options = getCatalogOptions();
  const current = getProductIdPrefixes();

  if (current.availablePrefixes.includes(safePrefix)) {
    throw new Error(`El prefijo ${safePrefix} ya existe.`);
  }

  options.productIdPrefixes = {
    ...current,
    availablePrefixes: [...current.availablePrefixes, safePrefix]
  };
  saveState();
  return options.productIdPrefixes;
}

/**
 * Actualiza un prefijo existente en la lista administrable
 */
export function updateAvailableProductIdPrefix(oldPrefix, newPrefix) {
  const safeOldPrefix = sanitizePrefix(oldPrefix);
  const safeNewPrefix = sanitizePrefix(newPrefix);

  if (!safeOldPrefix || !safeNewPrefix) {
    throw new Error('Prefijos inválidos. Usa solo letras y números.');
  }

  const options = getCatalogOptions();
  const current = getProductIdPrefixes();

  if (!current.availablePrefixes.includes(safeOldPrefix)) {
    throw new Error(`El prefijo ${safeOldPrefix} no existe.`);
  }

  if (safeOldPrefix !== safeNewPrefix && current.availablePrefixes.includes(safeNewPrefix)) {
    throw new Error(`El prefijo ${safeNewPrefix} ya existe.`);
  }

  const availablePrefixes = current.availablePrefixes.map(prefix =>
    prefix === safeOldPrefix ? safeNewPrefix : prefix
  );

  const byProductType = { ...current.byProductType };
  Object.keys(byProductType).forEach(productType => {
    if (byProductType[productType] === safeOldPrefix) {
      byProductType[productType] = safeNewPrefix;
    }
  });

  options.productIdPrefixes = {
    availablePrefixes,
    byProductType
  };
  saveState();
  return options.productIdPrefixes;
}

/**
 * Elimina prefijo de la lista administrable
 */
export function removeAvailableProductIdPrefix(prefix) {
  const safePrefix = sanitizePrefix(prefix);
  if (!safePrefix) {
    throw new Error('Prefijo inválido.');
  }

  const options = getCatalogOptions();
  const current = getProductIdPrefixes();

  if (!current.availablePrefixes.includes(safePrefix)) {
    throw new Error(`El prefijo ${safePrefix} no existe.`);
  }

  if (current.availablePrefixes.length === 1) {
    throw new Error('Debe existir al menos un prefijo disponible.');
  }

  const usedInType = Object.entries(current.byProductType)
    .filter(([, value]) => value === safePrefix)
    .map(([key]) => key);

  if (usedInType.length > 0) {
    throw new Error(`No se puede eliminar ${safePrefix}; está asignado a tipos: ${usedInType.join(', ')}`);
  }

  options.productIdPrefixes = {
    ...current,
    availablePrefixes: current.availablePrefixes.filter(item => item !== safePrefix)
  };
  saveState();
  return options.productIdPrefixes;
}

/**
 * Previsualiza el siguiente ID para un tipo de producto
 */
export function previewNextProductId(productType, explicitPrefix = null) {
  const prefix = getPrefixForProductType(productType, explicitPrefix);
  const nextSequence = getNextSequenceForPrefix(prefix);
  return buildProductId(prefix, nextSequence);
}

/**
 * Reasigna IDs existentes según la configuración de prefijos vigente
 */
export function applyProductIdPrefixesToExistingProducts() {
  const changed = applyProductIdPrefixesInPlace();
  saveState();
  return {
    changed,
    total: getProducts().length
  };
}

/**
 * Agrega una nueva opción a un atributo
 */
export function addAttributeOption(attributeName, optionData) {
  const options = getState().catalogOptions;
  
  if (!options[attributeName]) {
    throw new Error(`Atributo ${attributeName} no existe`);
  }

  const newOption = {
    value: optionData.value,
    label: optionData.label || optionData.value
  };

  // Evitar duplicados
  if (options[attributeName].some(opt => opt.value === newOption.value)) {
    throw new Error(`Opción ${newOption.value} ya existe`);
  }

  options[attributeName].push(newOption);
  saveState();
  
  return newOption;
}

/**
 * Actualiza una opción de atributo
 */
export function updateAttributeOption(attributeName, oldValue, newOptionData) {
  const options = getState().catalogOptions;
  
  if (!options[attributeName]) {
    throw new Error(`Atributo ${attributeName} no existe`);
  }

  const idx = options[attributeName].findIndex(opt => opt.value === oldValue);
  if (idx === -1) {
    throw new Error(`Opción ${oldValue} no encontrada`);
  }

  options[attributeName][idx] = {
    value: newOptionData.value,
    label: newOptionData.label || newOptionData.value
  };
  
  saveState();
  return options[attributeName][idx];
}

/**
 * Elimina una opción de atributo
 */
export function deleteAttributeOption(attributeName, value) {
  const options = getState().catalogOptions;
  
  if (!options[attributeName]) {
    throw new Error(`Atributo ${attributeName} no existe`);
  }

  const idx = options[attributeName].findIndex(opt => opt.value === value);
  if (idx === -1) {
    throw new Error(`Opción ${value} no encontrada`);
  }

  options[attributeName].splice(idx, 1);
  saveState();
}

/**
 * Obtiene todas las categorías (array plano)
 */
export function getAllCategories() {
  const options = getState().catalogOptions;
  return options.categories || [];
}

/**
 * Obtiene categorías raíz (nivel 0)
 */
export function getRootCategories() {
  const all = getAllCategories();
  return all.filter(cat => cat.level === 0).sort((a, b) => (a.order || 0) - (b.order || 0));
}

/**
 * Obtiene una categoría por ID
 */
export function getCategoryById(categoryId) {
  const all = getAllCategories();
  return all.find(cat => cat.id === categoryId);
}

/**
 * Obtiene categorías hijas (relacionadas como padre)
 */
export function getChildCategories(parentId, level) {
  const all = getAllCategories();
  // Si se especifica nivel, devolver categorías de ese nivel que tengan parentId como padre
  if (level !== undefined) {
    return all.filter(cat => 
      cat.level === level && 
      cat.parentIds && 
      cat.parentIds.includes(parentId)
    ).sort((a, b) => (a.order || 0) - (b.order || 0));
  }
  // Si no, devolver todas las categorías que tengan parentId como padre (siguiente nivel)
  return all.filter(cat => 
    cat.parentIds && 
    cat.parentIds.includes(parentId)
  ).sort((a, b) => (a.order || 0) - (b.order || 0));
}

/**
 * Obtiene categorías padres de una categoría
 */
export function getParentCategories(categoryId) {
  const all = getAllCategories();
  const category = all.find(cat => cat.id === categoryId);
  if (!category || !category.parentIds) return [];
  return all.filter(cat => category.parentIds.includes(cat.id))
    .sort((a, b) => (a.order || 0) - (b.order || 0));
}

/**
 * Agrega una nueva categoría
 */
export function addCategory(categoryData) {
  const options = getState().catalogOptions;
  if (!options.categories) {
    options.categories = [];
  }

  const newCategory = {
    id: `cat-${categoryData.level}-${Date.now()}`,
    code: categoryData.code || '',
    label: categoryData.label || '',
    level: categoryData.level || 0,
    description: categoryData.description || '',
    longDescription: categoryData.longDescription || '',
    externalCode: categoryData.externalCode || '',
    order: categoryData.order || 0,
    mainImageUrl: categoryData.mainImageUrl || '',
    mobileImageUrl: categoryData.mobileImageUrl || '',
    parentIds: categoryData.parentIds || []
  };

  options.categories.push(newCategory);
  saveState();
  return newCategory;
}

/**
 * Actualiza una categoría
 */
export function updateCategory(categoryId, updates) {
  const options = getState().catalogOptions;
  const all = options.categories || [];
  
  const idx = all.findIndex(cat => cat.id === categoryId);
  if (idx === -1) {
    throw new Error(`Categoría ${categoryId} no encontrada`);
  }
  
  all[idx] = { ...all[idx], ...updates };
  saveState();
  return all[idx];
}

/**
 * Elimina una categoría y ajusta sus referencias
 */
export function deleteCategory(categoryId) {
  const options = getState().catalogOptions;
  const all = options.categories || [];
  
  const idx = all.findIndex(cat => cat.id === categoryId);
  if (idx === -1) {
    throw new Error(`Categoría ${categoryId} no encontrada`);
  }
  
  // Remover de parentIds en otras categorías
  for (const cat of all) {
    if (cat.parentIds) {
      cat.parentIds = cat.parentIds.filter(pid => pid !== categoryId);
    }
  }
  
  // Eliminar la categoría
  all.splice(idx, 1);
  saveState();
}

/**
 * Agrega una relación padre-hijo (para categorías con relaciones muchos a muchos)
 */
export function addCategoryParent(categoryId, parentId) {
  const options = getState().catalogOptions;
  const all = options.categories || [];
  
  const category = all.find(cat => cat.id === categoryId);
  if (!category) {
    throw new Error(`Categoría ${categoryId} no encontrada`);
  }
  
  if (!category.parentIds) category.parentIds = [];
  if (!category.parentIds.includes(parentId)) {
    category.parentIds.push(parentId);
  }
  
  saveState();
}

/**
 * Remueve una relación padre-hijo
 */
export function removeCategoryParent(categoryId, parentId) {
  const options = getState().catalogOptions;
  const all = options.categories || [];
  
  const category = all.find(cat => cat.id === categoryId);
  if (!category || !category.parentIds) {
    return;
  }
  
  category.parentIds = category.parentIds.filter(pid => pid !== parentId);
  saveState();
}

/**
 * Reestablece el estado a los datos seed originales
 */
export async function resetToSeed() {
  const seedData = await loadSeedData();
  
  cachedState = {
    version: SCHEMA_VERSION,
    skus: seedData.skus,
    products: seedData.products,
    catalogOptions: seedData.options,
    security: buildSecurityState(seedData.options?.security, {}),
    lastUpdated: new Date().toISOString()
  };

  saveState();
  console.log('Reset to seed data');
  
  return cachedState;
}

/**
 * Limpia todo localStorage
 */
export function clearStorage() {
  localStorage.removeItem(STORAGE_KEY);
  cachedState = null;
}

export function getRoles() {
  return getState().security?.roles || [];
}

export function getUsers() {
  return getState().security?.users || [];
}

export function getUserById(userId) {
  return getUsers().find(user => user.id === userId) || null;
}

export function getUserByUsername(username) {
  const safeUsername = sanitizeUsername(username);
  return getUsers().find(user => user.username === safeUsername) || null;
}

export function getSession() {
  return getState().security?.session || { currentUserId: null, issuedAt: null };
}

export function getCurrentUser() {
  const session = getSession();
  if (!session.currentUserId) {
    return null;
  }
  const user = getUserById(session.currentUserId);
  return user && user.active ? user : null;
}

export function login(username, password) {
  const safeUsername = sanitizeUsername(username);
  const safePassword = String(password || '').trim();
  const user = getUsers().find(item => item.username === safeUsername && item.password === safePassword && item.active);
  if (!user) {
    throw new Error('Usuario o contraseña inválidos.');
  }

  const security = getState().security;
  security.session = {
    currentUserId: user.id,
    issuedAt: new Date().toISOString()
  };
  saveState();
  return user;
}

export function logout() {
  const security = getState().security;
  security.session = {
    currentUserId: null,
    issuedAt: null
  };
  saveState();
}

export function hasPermission(permission, user = getCurrentUser()) {
  if (!permission) {
    return true;
  }
  if (!user || !user.active) {
    return false;
  }

  const roles = getRoles();
  const permissions = new Set();
  (user.roles || []).forEach(roleId => {
    const role = roles.find(item => item.id === roleId);
    (role?.permissions || []).forEach(item => permissions.add(item));
  });

  return permissions.has('*') || permissions.has(permission);
}

export function createUser(userData) {
  const users = getUsers();
  const roles = getRoles();
  const validRoleIds = roles.map(role => role.id);
  const username = sanitizeUsername(userData?.username);
  if (!username) {
    throw new Error('Username requerido.');
  }
  if (getUserByUsername(username)) {
    throw new Error(`El usuario ${username} ya existe.`);
  }

  const password = String(userData?.password || '').trim();
  if (!password) {
    throw new Error('Password requerido.');
  }

  const nextNumber = users.reduce((max, user) => {
    const match = /^USR-(\d+)$/.exec(user.id || '');
    if (!match) return max;
    const value = Number.parseInt(match[1], 10);
    return Number.isFinite(value) && value > max ? value : max;
  }, 0) + 1;

  const now = new Date().toISOString();
  const newUser = normalizeUser({
    id: `USR-${String(nextNumber).padStart(3, '0')}`,
    username,
    password,
    displayName: userData?.displayName || username,
    email: userData?.email || '',
    active: userData?.active !== false,
    roles: Array.isArray(userData?.roles) ? userData.roles : [],
    createdAt: now,
    updatedAt: now
  }, validRoleIds);

  if (newUser.roles.length === 0) {
    throw new Error('Debes asignar al menos un rol válido.');
  }

  users.push(newUser);
  saveState();
  return newUser;
}

export function updateUser(userId, updates) {
  const users = getUsers();
  const index = users.findIndex(user => user.id === userId);
  if (index === -1) {
    throw new Error(`Usuario ${userId} no encontrado.`);
  }

  const roles = getRoles();
  const validRoleIds = roles.map(role => role.id);
  const current = users[index];
  const next = normalizeUser({
    ...current,
    ...updates,
    id: current.id,
    username: current.username,
    updatedAt: new Date().toISOString()
  }, validRoleIds);

  if (next.roles.length === 0) {
    throw new Error('Debes asignar al menos un rol válido.');
  }

  users[index] = next;

  if (!next.active && getSession().currentUserId === next.id) {
    logout();
  } else {
    saveState();
  }

  return next;
}

export function disableUser(userId) {
  return updateUser(userId, { active: false });
}
