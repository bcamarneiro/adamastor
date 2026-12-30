import { supabase } from './supabase.js';

const EXTENSION_PRIORITY: Record<string, number> = {
  webp: 3,
  png: 2,
  jpg: 1,
  jpeg: 1,
};

async function main() {
  console.log('Updating deputy photo URLs in database...\n');

  // List all photos in storage
  const { data: photos, error: listError } = await supabase.storage
    .from('deputy-photos')
    .list('', { limit: 1000 });

  if (listError) {
    console.error('Error listing photos:', listError.message);
    process.exit(1);
  }

  console.log(`Found ${photos?.length || 0} photos in storage\n`);

  // Get all deputies
  const { data: deputies, error: deputiesError } = await supabase
    .from('deputies')
    .select('id, external_id, short_name');

  if (deputiesError) {
    console.error('Error fetching deputies:', deputiesError.message);
    process.exit(1);
  }

  // Map external_id -> preferred filename in storage (preferring .webp over .png/.jpg)
  const photoFiles = new Map<string, string>();
  for (const photo of photos || []) {
    const match = photo.name.match(/^(\d+)\.(webp|png|jpe?g)$/i);
    if (!match?.[1] || !match[2]) continue;
    const extId = match[1];
    const ext = match[2].toLowerCase();
    const existing = photoFiles.get(extId);
    if (!existing) {
      photoFiles.set(extId, photo.name);
      continue;
    }
    const existingExt = existing.split('.').pop()?.toLowerCase() ?? '';
    if ((EXTENSION_PRIORITY[ext] ?? 0) > (EXTENSION_PRIORITY[existingExt] ?? 0)) {
      photoFiles.set(extId, photo.name);
    }
  }

  let updateCount = 0;
  for (const deputy of deputies || []) {
    const fileName = photoFiles.get(deputy.external_id);
    if (fileName) {
      const { data } = supabase.storage.from('deputy-photos').getPublicUrl(fileName);

      const { error: updateError } = await supabase
        .from('deputies')
        .update({ photo_url: data.publicUrl })
        .eq('id', deputy.id);

      if (updateError) {
        console.error(`  Error updating ${deputy.short_name}:`, updateError.message);
      } else {
        updateCount++;
      }
    }
  }

  console.log(`\nUpdated ${updateCount} photo URLs in database`);
  console.log('Done!');
}

main().catch(console.error);
