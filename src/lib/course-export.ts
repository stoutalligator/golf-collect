/**
 * One course's data as JSON, for the "Download this course's data" action (ODbL share-alike: the course facts we
 * serve are offered under the same licence). Course facts only, from the scorecard already loaded in the app; never
 * player data. On web it downloads a .json file; on a phone it opens the share sheet (save to Files, AirDrop, Mail).
 */
import { Platform, Share } from 'react-native';

import type { Course } from '@/domain/types';
import { COURSE_DATA_CREDIT } from '@/lib/credits';

export function courseDataJson(course: Course): string {
  const { tags: _tags, ...facts } = course;
  return JSON.stringify(
    {
      attribution: COURSE_DATA_CREDIT,
      attributionLinks: ['https://www.openstreetmap.org/copyright', 'https://opengolfapi.org/attribution'],
      licence: 'Open Database License (ODbL) 1.0',
      licenceUrl: 'https://opendatacommons.org/licenses/odbl/1-0/',
      notice: 'Course facts from OpenStreetMap via OpenGolfAPI, with our checks and corrections. Keep the attribution, and share any database you derive from this under the ODbL.',
      exported: new Date().toISOString().slice(0, 10),
      course: facts,
    },
    null,
    2,
  );
}

export async function shareCourseData(course: Course): Promise<void> {
  const json = courseDataJson(course);
  const filename = `${course.id}.json`;
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  await Share.share({ title: filename, message: json });
}
