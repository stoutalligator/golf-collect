import { LegalDoc } from '@/components/legal-doc';
import { privacyPolicy } from '@/lib/legal';

export default function Privacy() {
  return <LegalDoc title="Privacy policy" sections={privacyPolicy()} />;
}
