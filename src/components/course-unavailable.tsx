import { Button, Empty, SheetScreen } from '@/components/ui';

/** A course page with nothing to show: gone, or (more often) not reachable right now. */
export function CourseUnavailable({ missing, onRetry }: { missing: boolean; onRetry: () => void }) {
  return (
    <SheetScreen title="Course" back refreshable={false}>
      <Empty
        title={missing ? 'Course not found' : 'Couldn’t load this course'}
        body={missing ? 'It may have been removed.' : 'Check your connection, then try again.'}
      />
      {missing ? null : <Button label="Try again" onPress={onRetry} />}
    </SheetScreen>
  );
}
