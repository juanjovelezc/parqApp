import React from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from '@/theme/colors';

export function Logo({ size = 80 }: { size?: number }) {
  return (
    <View>
      <Svg width={size} height={size} viewBox="0 0 80 80">
        <Rect x="4" y="4" width="72" height="72" rx="18" fill={colors.primary} />
        <Path
          d="M28 22h18c8.3 0 14 5.7 14 13s-5.7 13-14 13H36v10h-8V22zm8 8v10h10c2.8 0 5-2.2 5-5s-2.2-5-5-5H36z"
          fill={colors.white}
        />
      </Svg>
    </View>
  );
}
