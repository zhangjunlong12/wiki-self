import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

interface TabBarProps {
  tabs: { key: string; label: string }[];
  activeTab: string;
  onTabPress: (key: string) => void;
  activeBg: string;
  activeText: string;
  inactiveBg: string;
  inactiveText: string;
  borderColor: string;
  backgroundColor: string;
}

export function TabBar({
  tabs,
  activeTab,
  onTabPress,
  activeBg,
  activeText,
  inactiveBg,
  inactiveText,
  borderColor,
  backgroundColor,
}: TabBarProps) {
  return (
    <View style={[styles.container, { borderBottomColor: borderColor, backgroundColor }]}>
      {tabs.map(tab => {
        const isActive = tab.key === activeTab;
        return (
          <TouchableOpacity
            key={tab.key}
            style={[
              styles.tab,
              { backgroundColor: isActive ? activeBg : inactiveBg },
            ]}
            onPress={() => onTabPress(tab.key)}
            activeOpacity={0.7}
          >
            <Text style={[styles.text, { color: isActive ? activeText : inactiveText }]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  tab: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 16,
  },
  text: {
    fontSize: 13,
  },
});
