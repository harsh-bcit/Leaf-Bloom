import React, {
  useEffect,
  useState
} from 'react';

import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet
} from 'react-native';

import { useAuth } from '../../context/AuthContext';

import {
  colors,
  font,
  MAX_W
} from '../../theme';

import AuthModal from '../auth/AuthModal';
import Skeleton from '../common/Skeleton';

import RetailShell from '../common/RetailShell';
import OwnerWelcome from './OwnerWelcome';
import OwnerOverview from './OwnerOverview';
import OwnerProducts from './OwnerProducts';
import OwnerOrders from './OwnerOrders';


const tabs = [

  {
    key: 'overview',
    label: 'Overview',
    path: '/owner'
  },

  {
    key: 'products',
    label: 'Products & Pricing',
    path: '/owner/products'
  },

  {
    key: 'orders',
    label: 'Orders',
    path: '/owner/orders'
  }

];


const OWNER_SECTIONS = {
  overview: {
    title: 'Owner dashboard',
    intro: 'Manage your products, selling prices and customer orders.'
  },
  products: {
    title: 'Products & Pricing',
    intro: 'Select products to sell, manage costs and configure selling prices.'
  },
  orders: {
    title: 'Retail orders',
    intro: 'Confirm, pack and dispatch customer orders as they come in.'
  }
};

function navigate(path) {

  window.location.assign(path);

}


function ProductManagement({ accessToken }) {

  const [feed, setFeed] = useState({

    commodities: [],
    pending: true,
    error: ''

  });


  const [version, setVersion] = useState(0);


  useEffect(() => {

    let controller;
    let active = true;


    async function load() {

      controller?.abort();

      controller = new AbortController();

      const { signal } = controller;

      try {

        const response = await fetch(

          '/api/gurgaon/owner-references',

          {

            headers: {

              Accept: 'application/json',

              Authorization: `Bearer ${accessToken}`

            },

            cache: 'no-store',

            signal

          }

        );


        if (!response.ok) {

          throw new Error(
            'Unable to load price references.'
          );

        }


        const body = await response.json();


        if (
          body.role !== 'owner' ||
          !Array.isArray(body.commodities)
        ) {

          throw new Error(
            'Invalid price reference response.'
          );

        }


        if (active && !signal.aborted) {

          setFeed({

            commodities: body.commodities,

            pending: false,

            error: ''

          });

        }

      } catch (error) {

        if (active && !signal.aborted) {

          setFeed(previous => ({

            ...previous,

            pending: false,

            error: error.message

          }));

        }

      }

    }


    load();

    const timer = setInterval(
      load,
      5 * 60 * 1000
    );


    return () => {

      active = false;

      controller?.abort();

      clearInterval(timer);

    };

  }, [accessToken, version]);


  return (

    <View style={{ gap: 12 }}>

      {!!feed.error && (

        <View style={s.panel}>

          <Text style={s.note}>

            {feed.error}

          </Text>

          <Pressable

            style={s.button}

            onPress={() =>
              setVersion(v => v + 1)
            }

          >

            <Text style={s.buttonText}>
              Retry
            </Text>

          </Pressable>

        </View>

      )}


      <OwnerProducts

        commodities={feed.commodities}

        marketUnavailable={
          feed.pending || Boolean(feed.error)
        }

      />

    </View>

  );

}


export default function OwnerPortal() {

  const {

    user,

    role,

    loading,

    roleLoading,

    accessToken,

    signOut

  } = useAuth();


  const path = window.location.pathname
    .replace(/\/+$/, '');


  const activeTab =

    tabs.find(tab => tab.path === path)?.key ||

    'overview';


  async function logout() {

    await signOut();

    window.location.replace('/');

  }


  // Wait until authentication and role
  // verification are complete.

  if (loading || roleLoading) {

    return <Skeleton type="dashboard" />;

  }


  // Dedicated owner login.

  if (!user) {

    return (

      <View style={s.center}>

        <Text style={s.title}>
          Owner Portal
        </Text>

        <AuthModal

          visible

          ownerOnly

          onClose={() => navigate('/')}

          onAuthenticated={() => {}}

        />

      </View>

    );

  }


  // Reject all non-owner accounts.

  if (role !== 'owner' || !accessToken) {

    return (

      <View style={s.center}>

        <Text style={s.title}>
          Access Restricted
        </Text>

        <Text style={s.note}>

          This dashboard is available only to
          authorized store owners.

        </Text>

        <Pressable
          style={s.button}
          onPress={logout}
        >

          <Text style={s.buttonText}>
            Sign out and return to store
          </Text>

        </Pressable>

      </View>

    );

  }


  // Authorized owner dashboard.
  return (
    <RetailShell
      ownerMode={true}
      screen={activeTab}
      navigate={key => {
        if (key === 'storefront') {
          try { sessionStorage.setItem('leaf-bloom-owner-preview', '1'); } catch {}
          navigate('/');
          return;
        }
        const tab = tabs.find(
          t => t.key === key
        );
        if (tab) {
          navigate(tab.path);
        }
      }}
      logout={logout}
    >
      <ScrollView
        style={{
          flex: 1,
          backgroundColor: colors.page
        }}
        contentContainerStyle={{
          paddingBottom: 40
        }}
        keyboardShouldPersistTaps="handled"
      >
        <OwnerWelcome
          user={user}
          {...OWNER_SECTIONS[activeTab]}
        />
        {activeTab === 'overview' && (
          <OwnerOverview
            onManageProducts={() =>
              navigate('/owner/products')
            }
            onManageOrders={() =>
              navigate('/owner/orders')
            }
          />
        )}
        {activeTab === 'products' && (
          <ProductManagement
            accessToken={accessToken}
          />
        )}
        {activeTab === 'orders' && (
          <OwnerOrders
            accessToken={accessToken}
          />
        )}
      </ScrollView>
    </RetailShell>
  );
}


const s = StyleSheet.create({

  root: {

    flex: 1,

    backgroundColor: colors.page

  },

  container: {

    paddingBottom: 40

  },

  center: {

    flex: 1,

    backgroundColor: colors.page,

    alignItems: 'center',

    justifyContent: 'center',

    padding: 24,

    gap: 16

  },

  header: {

    backgroundColor: colors.forest950,

    paddingHorizontal: 24,

    paddingVertical: 30

  },

  headerContent: {

    width: '100%',

    maxWidth: MAX_W,

    alignSelf: 'center',

    gap: 10

  },

  brand: {

    fontFamily: font.family,

    fontWeight: '700',

    color: colors.mintOnDark,

    fontSize: 15

  },

  headerTitle: {

    fontSize: 30,

    fontWeight: '800',

    color: '#FFFFFF',

    fontFamily: font.family

  },

  headerNote: {

    color: colors.mint,

    fontFamily: font.family,

    fontSize: 14

  },

  actions: {

    flexDirection: 'row',

    flexWrap: 'wrap',

    gap: 10,

    marginTop: 12

  },

  content: {

    width: '100%',

    maxWidth: MAX_W,

    alignSelf: 'center',

    padding: 12,

    gap: 12

  },

  navigation: {

    flexDirection: 'row',

    flexWrap: 'wrap',

    backgroundColor: colors.card,

    padding: 8,

    gap: 8,

    borderRadius: 16,

    borderWidth: 1,

    borderColor: colors.line

  },

  tab: {

    paddingVertical: 12,

    paddingHorizontal: 18,

    borderRadius: 10

  },

  activeTab: {

    backgroundColor: colors.forest800

  },

  tabText: {

    fontFamily: font.family,

    fontWeight: '700',

    color: colors.ink

  },

  activeTabText: {

    color: '#FFFFFF'

  },

  title: {

    fontFamily: font.family,

    fontSize: 24,

    fontWeight: '800',

    color: colors.forest800

  },

  note: {

    fontFamily: font.family,

    fontSize: 14,

    color: colors.muted,

    lineHeight: 20

  },

  panel: {

    backgroundColor: colors.card,

    padding: 16,

    borderRadius: 16,

    gap: 10

  },

  button: {

    paddingHorizontal: 16,

    paddingVertical: 12,

    backgroundColor: colors.forest800,

    borderRadius: 10,

    alignSelf: 'flex-start'

  },

  outlineButton: {

    borderWidth: 1,

    borderColor: colors.mint,

    paddingHorizontal: 16,

    paddingVertical: 12,

    borderRadius: 10

  },

  buttonText: {

    color: '#FFFFFF',

    fontWeight: '700',

    fontFamily: font.family

  }

});
