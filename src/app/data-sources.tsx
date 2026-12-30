/**
 * Course data credits and licence. OpenGolfAPI asks for its attribution line to be visible or one tap away wherever
 * course data shows (https://opengolfapi.org/attribution); course pages link here with `?course=<id>`. The course facts
 * are ODbL 1.0, so our version of them (with our checks and corrections) is offered under the same licence, one course
 * at a time: opened from a course, this screen downloads that course's data.
 */
import { useLocalSearchParams } from 'expo-router';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Group, ListRow, SheetScreen } from '@/components/ui';
import { shareCourseData } from '@/lib/course-export';
import { COURSE_DATA_CREDIT } from '@/lib/credits';
import { notAffiliated } from '@/lib/legal';
import { useCourse } from '@/state/app-data';
import { colors, fonts, space, themed, type } from '@/theme';

const LINKS = {
  osm: 'https://www.openstreetmap.org/copyright',
  odbl: 'https://opendatacommons.org/licenses/odbl/1-0/',
  opengolfapi: 'https://opengolfapi.org/attribution',
};

const open = (url: string) => () => {
  Linking.openURL(url).catch(() => {});
};

export default function DataSources() {
  const { course: courseId } = useLocalSearchParams<{ course?: string }>();
  const { course } = useCourse(courseId);
  return (
    <SheetScreen title="Course data" back>
      <View style={styles.block}>
        <Text style={styles.credit}>{COURSE_DATA_CREDIT}</Text>
        <Text style={styles.body}>
          Course names, locations, scorecards and tees come from OpenGolfAPI, built on OpenStreetMap. We check every course
          before it’s listed, and research some by hand against the course’s own scorecard; each course page says which.
        </Text>
        <Text style={styles.body}>Hole maps, and the artwork on collectibles and cards, are drawn by us from OpenStreetMap map data.</Text>
        <Text style={styles.body}>{notAffiliated()}</Text>
      </View>

      <Group>
        <ListRow icon="pin" label="OpenStreetMap" sub="Copyright and license" onPress={open(LINKS.osm)} />
        <ListRow icon="flag" label="OpenGolfAPI" sub="Sources and attribution" onPress={open(LINKS.opengolfapi)} />
        <ListRow icon="book" label="Open Database License 1.0" sub="The license the course data is under" onPress={open(LINKS.odbl)} />
      </Group>

      <View style={styles.block}>
        <Text style={styles.heading}>Our course data</Text>
        <Text style={styles.body}>
          Each course’s data, including our checks and corrections, is available under the same Open Database License.
          Your rounds, stats, collection and the app’s artwork aren’t part of it.
          {course ? '' : ' To download a course’s data, open the course and tap the credit at the bottom of its page.'}
        </Text>
      </View>
      {course ? (
        <Group>
          <ListRow icon="share" label={`Download ${course.name} data`} sub="JSON: holes, tees, ratings and sources" onPress={() => void shareCourseData(course).catch(() => {})} />
        </Group>
      ) : null}
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  block: { gap: space.sm, paddingHorizontal: space.xs },
  credit: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.fairway },
  heading: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway },
  body: { ...type.caption, fontSize: 14, lineHeight: 20, color: colors.ink },
}));
