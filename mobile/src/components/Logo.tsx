import React from 'react';
import Svg, { Circle, G, Rect } from 'react-native-svg';

interface LogoProps {
  size?: number;
  circleColor?: string;
  strokeColor?: string;
}

export const Logo: React.FC<LogoProps> = ({
  size = 48,
  circleColor = '#FFFCEF',
  strokeColor = '#7A1F3D',
}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Circle cx="32" cy="32" r="29" fill={circleColor} stroke={strokeColor} strokeWidth="3" />
      <G fill={strokeColor}>
        <Rect x="18" y="17" width="28" height="5" />
        <Rect x="18" y="17" width="3" height="10" />
        <Rect x="43" y="17" width="3" height="10" />
        <Rect x="29.5" y="17" width="5" height="31" />
        <Rect x="24" y="44" width="16" height="4" />
      </G>
    </Svg>
  );
};
