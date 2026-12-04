// Generated from the plan — the page „platz-reservieren“: its workings are the hook, its look the block list.
import { DesignedPage, type BlockDrawers } from '@/components/public/DesignedPage';
import { DesignedEntry } from '@/components/public/DesignedEntry';
import { PAGE_BLOCKS } from '@/config/designs';
import { usePlatzReservierenPage } from '@/lib/journey/pages/PlatzReservieren';

// the drawers of the block types this page has — nothing else is loaded with it
const DRAW = { entry: DesignedEntry } as unknown as BlockDrawers;

export default function PlatzReservieren() {
  return <DesignedPage slug="platz-reservieren" blocks={PAGE_BLOCKS['platz-reservieren']} page={usePlatzReservierenPage()} draw={DRAW} />;
}
