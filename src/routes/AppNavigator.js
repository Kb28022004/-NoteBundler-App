import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar, View, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import WelcomeScreen from '../screens/WelcomeScreen';
import StudentHome from '../screens/student/StudentHome';
import SendOtp from '../screens/SendOtp';
import VerifyOtp from '../screens/VerifyOtp';
import StudentProfileSetup from '../screens/student/StudentProfileSetup';
import TopperProfileSetup from '../screens/topper/TopperProfileSetup';
import TopperVerification from '../screens/topper/TopperVerification';
import TopperApprovalPending from '../screens/topper/TopperApprovalPending';
import TopperHome from '../screens/topper/TopperHome';
import TopperDashboard from '../screens/topper/TopperDashboard';
import TopperProfile from '../screens/topper/TopperProfile';
import NotePreview from '../screens/topper/NotePreview';
import TopperNoteDetails from '../screens/topper/TopperNoteDetails';
import UploadNotes from '../screens/topper/UploadNotes';
import UploadLecture from '../screens/topper/UploadLecture';
import MyUploads from '../screens/topper/MyUploads';
import EditLecture from '../screens/topper/EditLecture';
import MySoldNotes from '../screens/topper/MySoldNotes';
import AllNoteBuyers from '../screens/topper/AllNoteBuyers';
import AllNoteReviews from '../screens/topper/AllNoteReviews';
import AllLectureReviews from '../screens/topper/AllLectureReviews';
import TopperReviews from '../screens/topper/TopperReviews';
import EarningsPayouts from '../screens/topper/EarningsPayouts';
import StudentProfileDetail from '../screens/topper/StudentProfileDetail';
import Followers from '../screens/topper/Followers';
import AdminProfileSetup from '../screens/admin/AdminProfileSetup';
import AdminDashboard from '../screens/admin/AdminDashboard';
import Store from '../screens/student/Store';
import MyLibrary from '../screens/student/MyLibrary';
import Profile from '../screens/student/Profile';
import FollowingList from '../screens/student/FollowingList';
import TransactionHistory from '../screens/student/TransactionHistory';
import TransactionDetails from '../screens/student/TransactionDetails';
import AccountSettings from '../screens/student/AccountSettings';
import EditAcademicProfile from '../screens/student/EditAcademicProfile';
import AllToppers from '../screens/student/AllToppers';
import Notifications from '../screens/student/Notifications';
import OrderDetails from '../screens/student/OrderDetails';
import ChatList from '../screens/shared/ChatList';
import ChatDetails from '../screens/shared/ChatDetails';
import ReferAndEarn from '../screens/shared/ReferAndEarn';
import Terms from '../screens/Terms';
import Privacy from '../screens/Privacy';
import ContactUs from '../screens/ContactUs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useState, useEffect } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { GlobalChatListener } from '../components/GlobalChatListener';

import useTheme from '../hooks/useTheme';

const Stack = createNativeStackNavigator();

function GradientWrapper({ children }) {
    const themeCtx = useTheme();
    const theme = themeCtx?.theme ?? require('../theme/Theme').darkTheme;
    // Ensure `colors` is always a non-empty array of valid color strings.
    const bgGrad = theme?.colors?.backgroundGradient;
    const safeColors = Array.isArray(bgGrad) && bgGrad.length > 0
      ? bgGrad.filter(Boolean)
      : [theme?.colors?.background || '#000000', theme?.colors?.surface || '#111111'];

    return (
      <LinearGradient
        colors={safeColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.gradient}
      >
        {children}
      </LinearGradient>
    );
  }

const Tab = createBottomTabNavigator();

function TopperTabNavigator() {
  const themeCtx = useTheme();
  const theme = themeCtx?.theme ?? require('../theme/Theme').darkTheme;
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          height: 70,
          paddingBottom: 10,
        },
        tabBarActiveTintColor: '#00B1FC',
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;
          if (route.name === 'TopperHome') iconName = focused ? 'home' : 'home-outline';
          else if (route.name === 'TopperDashboard') iconName = focused ? 'grid' : 'grid-outline';
          else if (route.name === 'TopperUploads') iconName = focused ? 'cloud-upload' : 'cloud-upload-outline';
          else if (route.name === 'TopperProfile') iconName = focused ? 'person' : 'person-outline';
          return <Ionicons name={iconName} size={24} color={color} />;
        },
      })}
    >
      <Tab.Screen name="TopperHome" component={TopperHome} options={{ tabBarLabel: 'Home' }} />
      <Tab.Screen name="TopperDashboard" component={TopperDashboard} options={{ tabBarLabel: 'Dashboard' }} />
      <Tab.Screen name="TopperUploads" component={UploadNotes} options={{ tabBarLabel: 'Uploads' }} />
      <Tab.Screen name="TopperProfile" component={TopperProfile} options={{ tabBarLabel: 'Profile' }} />
    </Tab.Navigator>
  );
}

function StudentTabNavigator() {
  const themeCtx = useTheme();
  const theme = themeCtx?.theme ?? require('../theme/Theme').darkTheme;
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          height: 70,
          paddingBottom: 10,
        },
        tabBarActiveTintColor: '#00B1FC',
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;
          if (route.name === 'StudentHome') iconName = focused ? 'home' : 'home-outline';
          else if (route.name === 'MyLibrary') iconName = focused ? 'library' : 'library-outline';
          else if (route.name === 'Store') iconName = focused ? 'storefront' : 'storefront-outline';
          else if (route.name === 'Profile') iconName = focused ? 'person' : 'person-outline';
          return <Ionicons name={iconName} size={24} color={color} />;
        },
      })}
    >
      <Tab.Screen name="StudentHome" component={StudentHome} options={{ tabBarLabel: 'Home' }} />
      <Tab.Screen name="MyLibrary" component={MyLibrary} options={{ tabBarLabel: 'My Library' }} /> 
      <Tab.Screen name="Store" component={Store} options={{ tabBarLabel: 'Store' }} />
      <Tab.Screen name="Profile" component={Profile} options={{ tabBarLabel: 'Profile' }} />
    </Tab.Navigator>
  );
}

function DashboardWrapper(props) {
  const [role, setRole] = useState(null);
  const [isTopperVerified, setIsTopperVerified] = useState(null);

  useEffect(() => {
    const getRole = async () => {
      const user = await AsyncStorage.getItem('user');
      if (user) {
        const u = JSON.parse(user);
        setRole(u.role);
        setIsTopperVerified(u.isTopperVerified);
      }
    };
    getRole();
  }, []);

  if (role === 'TOPPER') {
    // If topper exists but not approved, show pending screen
    if (isTopperVerified === false) return <TopperApprovalPending navigation={props.navigation} />;
    return <TopperTabNavigator />;
  }

  return <StudentTabNavigator />;
}

export default function AppNavigator() {
  const themeCtx = useTheme();
  const theme = themeCtx?.theme ?? require('../theme/Theme').darkTheme;
  const isDarkMode = themeCtx?.isDarkMode ?? true;

  const AppTheme = {
    ...(isDarkMode ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDarkMode ? DarkTheme.colors : DefaultTheme.colors),
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.card,
      text: theme.colors.text,
      border: theme.colors.border,
      notification: theme.colors.primary,
    },
  };

  return (
    <NavigationContainer theme={AppTheme}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      <GlobalChatListener />

      <Stack.Navigator
        initialRouteName="Welcome"
        screenOptions={{
          headerStyle: {
            backgroundColor: "transparent",
          },
          headerTintColor: theme.colors.text,
          headerTransparent: true,
          contentStyle: {
            backgroundColor: theme.colors.background,
          },
          headerShown: false,
        }}
      >
        <Stack.Screen name="Welcome">
          {() => (
            <GradientWrapper>
              <WelcomeScreen />
            </GradientWrapper>
          )}
        </Stack.Screen>

        <Stack.Screen name="Home">
          {(props) => <DashboardWrapper {...props} />}
        </Stack.Screen>

        <Stack.Screen name="NotePreview" component={NotePreview} />
        <Stack.Screen name="TopperNoteDetails" component={TopperNoteDetails} />
        <Stack.Screen name="TopperLectureDetails" component={require('../screens/topper/TopperLectureDetails').default} />
        <Stack.Screen name="StudentNoteDetails" component={require('../screens/student/StudentNoteDetails').default} />
        <Stack.Screen name="StudentLectureDetails" component={require('../screens/student/StudentLectureDetails').default} />

        <Stack.Screen name="UploadNotes">
          {(props) => <UploadNotes {...props} />}
        </Stack.Screen>

        <Stack.Screen name="UploadLecture">
          {(props) => <UploadLecture {...props} />}
        </Stack.Screen>
        
        <Stack.Screen name="EditLecture" component={EditLecture} />

        <Stack.Screen name="SendOtp">
          {(props) => (
            <GradientWrapper>
              <SendOtp {...props} />
            </GradientWrapper>
          )}
        </Stack.Screen>

        <Stack.Screen name="VerifyOtp">
          {(props) => (
            <GradientWrapper>
              <VerifyOtp {...props} />
            </GradientWrapper>
          )}
        </Stack.Screen>

        <Stack.Screen name="StudentProfileSetup">
          {(props) => (
            <GradientWrapper>
              <StudentProfileSetup {...props} />
            </GradientWrapper>
          )}
        </Stack.Screen>

        <Stack.Screen name="TopperProfileSetup">
          {(props) => (
            <GradientWrapper>
              <TopperProfileSetup {...props} />
            </GradientWrapper>
          )}
        </Stack.Screen>

        <Stack.Screen name="TopperVerification">
          {(props) => (
            <GradientWrapper>
              <TopperVerification {...props} />
            </GradientWrapper>
          )}
        </Stack.Screen>

        <Stack.Screen name="TopperApprovalPending">
          {(props) => (
            <GradientWrapper>
              <TopperApprovalPending {...props} />
            </GradientWrapper>
          )}
        </Stack.Screen>

        <Stack.Screen name="PublicTopperProfile" component={require('../screens/topper/PublicTopperProfile').default} />
        <Stack.Screen name="FollowingList" component={FollowingList} />
        <Stack.Screen name="TransactionHistory" component={TransactionHistory} />
        <Stack.Screen name="TransactionDetails" component={TransactionDetails} />
        <Stack.Screen name="AccountSettings" component={AccountSettings} />
        <Stack.Screen name="EditAcademicProfile" component={EditAcademicProfile} />
        <Stack.Screen name="MyUploads" component={MyUploads} />
        <Stack.Screen name="MySoldNotes" component={MySoldNotes} />
        <Stack.Screen name="AllNoteBuyers" component={AllNoteBuyers} />
        <Stack.Screen name="AllNoteReviews" component={AllNoteReviews} />
        <Stack.Screen name="AllLectureReviews" component={AllLectureReviews} />
        <Stack.Screen name="TopperReviews" component={TopperReviews} />
        <Stack.Screen name="EarningsPayouts" component={EarningsPayouts} />
        <Stack.Screen name="StudentProfileDetail" component={StudentProfileDetail} />
        <Stack.Screen name="Followers" component={Followers} />
        <Stack.Screen name="AllToppers" component={AllToppers} />
        <Stack.Screen name="Notifications" component={Notifications} />
        <Stack.Screen name="OrderDetails" component={OrderDetails} />
        <Stack.Screen name="ChatList" component={ChatList} />
        <Stack.Screen name="ChatDetails" component={ChatDetails} />
        <Stack.Screen name="ReferAndEarn" component={ReferAndEarn} />

        <Stack.Screen name="Terms" component={Terms} />
        <Stack.Screen name="Privacy" component={Privacy} />
        <Stack.Screen name="ContactUs" component={ContactUs} />

        <Stack.Screen name="AdminProfileSetup">
          {(props) => (
            <GradientWrapper>
              <AdminProfileSetup {...props} />
            </GradientWrapper>
          )}
        </Stack.Screen>

        <Stack.Screen name="AdminDashboard">
          {(props) => (
            <GradientWrapper>
              <AdminDashboard {...props} />
            </GradientWrapper>
          )}
        </Stack.Screen>
      </Stack.Navigator>
    </NavigationContainer>  
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
});
