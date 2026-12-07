import React, { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { colors } from '../../theme';
import { useAuth } from '../../context/AuthContext';
import Header from './Header';
import BottomTabs from './BottomTabs';
import { SearchSheet } from './NavSearch';

// Frame shared by every page: sticky top bar, scrolling content (passed as children), phone tab bar.
export default function AppShell({ nav, activeKey, onNavigate, items = [], feed, lang, setLang, onSelect, onHome, onOpenAuth, searchable = true, children }) {
  const { width } = useWindowDimensions();
  const phone = width < 900;
  const { user } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <Header
        items={items} feed={feed} lang={lang} setLang={setLang} onSelect={onSelect} onHome={onHome} onOpenAuth={onOpenAuth}
        nav={nav} activeKey={activeKey} onNavigate={onNavigate}
      />
      <View style={{ flex: 1, minHeight: 0 }}>{children}</View>
      {phone && (
        <BottomTabs nav={nav} activeKey={activeKey} onNavigate={onNavigate} onSearch={searchable ? () => setSearchOpen(true) : undefined} user={user} onOpenAuth={onOpenAuth} />
      )}
      <SearchSheet visible={searchOpen} onClose={() => setSearchOpen(false)} items={items} lang={lang} onSelect={onSelect} />
    </View>
  );
}
