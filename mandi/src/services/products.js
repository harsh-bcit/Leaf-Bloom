import { supabase } from '../lib/supabase';

export async function loadMasterProducts() {
  const results = await Promise.all(['products', 'product_government_links', 'retail_products']
    .map(table => supabase.from(table).select('*')));
  for (const result of results) if (result.error) throw result.error;
  const [products, links, settings] = results.map(result => result.data || []);
  return { products, links, settings };
}

export async function createCustomProduct({ name, hindiName = '', category, description = '', costPaise }) {
  const { data, error } = await supabase.rpc('lb_create_custom_product', {
    p_name: name, p_hindi_name: hindiName, p_category: category,
    p_description: description, p_cost_paise: costPaise,
  });
  if (error) throw error;
  return data;
}

export function getProductImageUrl(path) {
  if (!path) return null;
  return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
}

async function setProductImage(productKey, path) {
  const { data, error } = await supabase.from('retail_products')
    .update({ image_path: path }).eq('commodity_key', productKey).select('*').single();
  if (error) throw error;
  return data;
}

export function productImageExtension(file) {
  const types = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  if (!Object.hasOwn(types, file.type)) throw new Error('Only JPG, PNG and WebP images are allowed.');
  if (!file.size || file.size > 1048576) throw new Error('Image size must be less than or equal to 1 MiB.');
  return types[file.type];
}

export async function uploadProductImage(productKey, file) {
  const extension = productImageExtension(file);
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) throw new Error('Please sign in again.');
  const path = data.user.id + '/' + crypto.randomUUID() + '.' + extension;
  const upload = await supabase.storage.from('product-images').upload(path, file, {
    contentType: file.type, upsert: false, cacheControl: '3600',
  });
  if (upload.error) throw upload.error;
  return setProductImage(productKey, path);
}

export function removeProductImage(productKey) {
  return setProductImage(productKey, null);
}
