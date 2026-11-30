import { LegalDoc } from '@/components/legal-doc';
import { LEGAL, termsOfService } from '@/lib/legal';

export default function Terms() {
  return (
    <LegalDoc
      title="Terms of service"
      sections={termsOfService()}
      extra={LEGAL.governingLaw ? [`These terms are governed by the laws of ${LEGAL.governingLaw}.`] : undefined}
    />
  );
}
