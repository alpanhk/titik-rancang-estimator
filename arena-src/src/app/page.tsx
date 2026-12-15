import {redirect} from 'next/navigation';
import {ensureStudioProject} from '@/lib/workspace';
export const dynamic='force-dynamic';
export default async function Home(){redirect('/proyek/'+await ensureStudioProject());}
