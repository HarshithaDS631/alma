import React, { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Image,
  Share,
  Alert,
  StatusBar,
  TextInput,
  Modal,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { getPosts, createPost, likePost, deletePost } from '../services/postService';
import { uploadFile, getImageUrl } from '../services/uploadService';
import getInitials from '../lib/getInitials';
import AppHeader from '../components/AppHeader';
import UserAvatar from '../components/UserAvatar';

const AdminHomeScreen = ({ navigation }) => {
  const { theme, isDarkMode } = useTheme();
  const styles = getStyles(theme, isDarkMode);

  const { width } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const isDesktop = isWeb && width >= 768;
  const contentWidth = isWeb ? Math.min(width, 800) : width;
  const webContainerStyle = isWeb ? { alignSelf: 'center', width: '100%', maxWidth: isDesktop ? 1200 : 800, flex: 1 } : { flex: 1 };
  
  const [likedPosts, setLikedPosts] = useState({});
  const [bookmarkedPosts, setBookmarkedPosts] = useState({});
  const [followedUsers, setFollowedUsers] = useState({});
  const [userAvatarUrl, setUserAvatarUrl] = useState('');
  const [followedSuggestions, setFollowedSuggestions] = useState({});
  const [searchText, setSearchText] = useState('');
  const [userInstitution, setUserInstitution] = useState('RV College of Engineering');
  const [userName, setUserName] = useState('RVCE Admin');
  const [userRole, setUserRole] = useState('Admin');
  const [userDepartment, setUserDepartment] = useState('Administration');
  const [userInitials, setUserInitials] = useState('RV');


  // Modal States
  const [activeModal, setActiveModal] = useState(null);
  const [selectedPost, setSelectedPost] = useState(null);
  const [commentText, setCommentText] = useState('');
  
  // Post Creation States
  const [posts, setPosts] = useState([]);
  const [isPosting, setIsPosting] = useState(false);
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostImage, setNewPostImage] = useState(null);

  const mockComments = [];

  const openModal = (type, post) => {
    setSelectedPost(post);
    setActiveModal(type);
  };

  const closeModal = () => {
    setActiveModal(null);
    setSelectedPost(null);
    setCommentText('');
    setNewPostContent('');
    setNewPostImage(null);
  };

  const fetchPosts = async () => {
    try {
      const data = await getPosts();
      if (Array.isArray(data)) {
        const formatted = data.map(p => ({
          id: p._id,
          user: p.user?.name || 'RVCE Admin',
          role: `${p.user?.role || 'Admin'} • ${p.user?.institution || 'RV College of Engineering'}`,
          avatar: getInitials(p.user?.name, 'RV'),
          content: p.content,
          image: p.image || p.image_url,
          likes: (p.likes || []).length,
          commentsCount: (p.comments || []).length,
          time: p.createdAt ? new Date(p.createdAt).toLocaleDateString() : 'Just now',
          raw: p
        }));
        setPosts(formatted);
      }
    } catch (err) {
      console.log('Error loading feed posts:', err.message);
    }
  };

  useEffect(() => {
    const fetchUserInfo = async () => {
      try {
        const userInfoString = await AsyncStorage.getItem('userInfo');
        if (userInfoString) {
          const userInfo = JSON.parse(userInfoString);
          if (userInfo.name) {
            setUserName(userInfo.name);
            setUserInitials(getInitials(userInfo.name));
          }
          if (userInfo.institution) {
            setUserInstitution(userInfo.institution);
          }
          if (userInfo.role) {
            setUserRole(userInfo.role);
          }
          if (userInfo.department || userInfo.branch) {
            setUserDepartment(userInfo.department || userInfo.branch);
          }
          const rawAv = userInfo.avatar_url || userInfo.profilePicture;
          if (rawAv) setUserAvatarUrl(getImageUrl(rawAv));
        }
      } catch (_) {}
    };
    fetchUserInfo();
    fetchPosts();
  }, []);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('userInfo').then(userInfoString => {
        if (userInfoString) {
          const userInfo = JSON.parse(userInfoString);
          if (userInfo.name) {
            setUserName(userInfo.name);
            setUserInitials(getInitials(userInfo.name));
          }
          const rawAv = userInfo.avatar_url || userInfo.profilePicture;
          if (rawAv) setUserAvatarUrl(getImageUrl(rawAv));
        }
      }).catch(() => {});
    }, [])
  );

  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.4,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const localUri = result.assets[0].uri;
        const uploaded = await uploadFile(localUri, result.assets[0].mimeType || 'image/jpeg', result.assets[0].fileName || 'post.jpg');
        setNewPostImage(uploaded || localUri);
      }
    } catch (err) {
      console.log('Image picker error:', err.message);
    }
  };

  const handleCreatePost = async () => {
    if (!newPostContent.trim() && !newPostImage) {
      if (Platform.OS === 'web') window.alert('Please enter text or select an image for your post.');
      else Alert.alert('Empty Post', 'Please enter text or select an image for your post.');
      return;
    }

    try {
      setIsPosting(true);
      await createPost({
        content: newPostContent.trim(),
        image: newPostImage
      });
      setNewPostContent('');
      setNewPostImage(null);
      closeModal();
      await fetchPosts();
      if (Platform.OS === 'web') window.alert('Post published successfully!');
      else Alert.alert('Success', 'Post published successfully!');
    } catch (err) {
      console.error('Failed to create post:', err);
      if (Platform.OS === 'web') window.alert('Failed to publish post: ' + (err.message || 'Please try again.'));
      else Alert.alert('Error', 'Failed to publish post: ' + (err.message || 'Please try again.'));
    } finally {
      setIsPosting(false);
    }
  };

  const handleDeletePost = async (postId) => {
    const confirmDelete = async () => {
      try {
        await deletePost(postId);
        setPosts(prev => prev.filter(p => p.id !== postId));
      } catch (e) {
        console.log('Error deleting post:', e.message);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Delete this post?')) confirmDelete();
    } else {
      Alert.alert('Delete Post', 'Are you sure you want to delete this post?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: confirmDelete }
      ]);
    }
  };

  // ─── Data ──────────────────────────────────────────────
  const suggestions = [];
  const eventsAndJobs = [];

  // ─── Handlers ──────────────────────────────────────────
  const toggleLike = async (postId) => {
    setLikedPosts((prev) => ({ ...prev, [postId]: !prev[postId] }));
    try {
      await likePost(postId);
    } catch (e) {}
  };

  const toggleBookmark = (postId) => {
    setBookmarkedPosts((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  const toggleFollow = (postId) => {
    setFollowedUsers((prev) => ({ ...prev, [postId]: !prev[postId] }));
  };

  const toggleSuggestionFollow = (id) => {
    setFollowedSuggestions((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleShare = async (post) => {
    try {
      await Share.share({
        message: `Check out this post from ${post.user} on Institution Alumni App:\n"${post.content}"`,
      });
    } catch (_error) {
      Alert.alert('Error', 'Could not share this post');
    }
  };

  const filteredPosts = searchText.trim()
    ? posts.filter(p =>
        (p.content || '').toLowerCase().includes(searchText.toLowerCase()) ||
        (p.user || '').toLowerCase().includes(searchText.toLowerCase())
      )
    : posts;

  const renderAdminHeroBanner = () => (
    <View style={styles.heroBannerCard}>
      <View style={styles.heroBannerGoldTopLine} />
      <View style={styles.heroBannerBody}>
        <View style={styles.heroBannerBadgePill}>
          <Ionicons name="shield-checkmark" size={13} color="#CAA025" style={{ marginRight: 5 }} />
          <Text style={styles.heroBannerBadgeText}>OFFICIAL INSTITUTION ADMIN PORTAL</Text>
        </View>
        <Text style={styles.heroInstitutionName}>{userInstitution}</Text>
        <Text style={styles.heroSpecialtyText}>
          Manage alumni verifications, publish institutional updates, and curate career & campus events.
        </Text>
        <View style={styles.heroBannerActionsRow}>
          <TouchableOpacity
            style={styles.heroBannerPrimaryBtn}
            onPress={() => navigation.navigate('AdminUsers')}
            activeOpacity={0.85}
          >
            <Ionicons name="people" size={15} color="#0A192F" style={{ marginRight: 6 }} />
            <Text style={styles.heroBannerPrimaryBtnText}>Users & Approvals</Text>
            <Ionicons name="arrow-forward" size={13} color="#0A192F" style={{ marginLeft: 5 }} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.heroBannerSecondaryBtn}
            onPress={() => openModal('post', null)}
            activeOpacity={0.85}
          >
            <Ionicons name="create-outline" size={15} color="#CAA025" style={{ marginRight: 6 }} />
            <Text style={styles.heroBannerSecondaryBtnText}>Share Post</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.heroBannerSecondaryBtn}
            onPress={() => navigation.navigate('AdminPanel')}
            activeOpacity={0.85}
          >
            <Ionicons name="grid-outline" size={15} color="#CAA025" style={{ marginRight: 6 }} />
            <Text style={styles.heroBannerSecondaryBtnText}>Admin Console</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  // ─── Sub-components ────────────────────────────────────
  const renderPostCard = (post) => (
    <View key={post.id} style={styles.postCard}>
      {/* Post header */}
      <View style={styles.postHeader}>
        <View style={styles.postUserAvatar}>
          <Text style={styles.avatarText}>{post.avatar}</Text>
        </View>
        <View style={styles.postUserInfo}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Text style={styles.postUserName}>{post.user}</Text>
            <Ionicons name="checkmark-circle" size={15} color="#CAA025" />
          </View>
          <Text style={styles.postUserRole}>{post.role}</Text>
        </View>
        <View style={styles.categoryBadge}>
          <Ionicons name="school" size={11} color={isDarkMode ? '#FDE68A' : '#CAA025'} style={{ marginRight: 4 }} />
          <Text style={styles.categoryBadgeText}>CAMPUS UPDATE</Text>
        </View>
        <TouchableOpacity
          style={{ padding: 6, marginLeft: 6 }}
          activeOpacity={0.7}
          onPress={() => handleDeletePost(post.id)}
        >
          <Ionicons name="trash-outline" size={18} color={theme.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Text-only content body above actions (matches Alumni Dashboard) */}
      {post.content && !post.image ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
          <Text style={styles.postContent}>{post.content}</Text>
        </View>
      ) : null}

      {/* Post image */}
      {post.image ? (
        <Image source={{ uri: post.image }} style={[styles.postImage, { width: '100%', height: contentWidth * 0.62 }]} />
      ) : null}

      {/* Action row */}
      <View style={styles.postActions}>
        <View style={styles.leftActions}>
          <TouchableOpacity onPress={() => toggleLike(post.id)} activeOpacity={0.6}>
            <Ionicons
              name={likedPosts[post.id] ? 'heart' : 'heart-outline'}
              size={25}
              color={likedPosts[post.id] ? '#FF3040' : theme.text}
            />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} activeOpacity={0.6} onPress={() => openModal('comments', post)}>
            <Ionicons name="chatbubble-outline" size={23} color={theme.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} activeOpacity={0.6} onPress={() => openModal('reshare', post)}>
            <Ionicons name="repeat-outline" size={25} color={theme.text} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => openModal('share', post)}
            activeOpacity={0.6}
          >
            <Ionicons name="paper-plane-outline" size={23} color={theme.text} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => toggleBookmark(post.id)} activeOpacity={0.6}>
          <Ionicons
            name={bookmarkedPosts[post.id] ? 'bookmark' : 'bookmark-outline'}
            size={23}
            color={bookmarkedPosts[post.id] ? '#CAA025' : theme.text}
          />
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View style={styles.postFooter}>
        <Text style={styles.likesText}>
          {post.likes} {post.likes === 1 ? 'like' : 'likes'}
        </Text>
        {post.content && post.image ? (
          <Text style={styles.postContent} numberOfLines={3}>
            {post.content}
          </Text>
        ) : null}
        {post.commentsCount > 0 && (
          <TouchableOpacity style={styles.commentBtn} onPress={() => openModal('comments', post)}>
            <Text style={styles.viewCommentsText}>
              View all {post.commentsCount} comments
            </Text>
          </TouchableOpacity>
        )}
        <Text style={styles.timeText}>{post.time ? String(post.time).toUpperCase() : 'JUST NOW'}</Text>
      </View>
    </View>
  );

  // ─── Render ────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <AppHeader
        navigation={navigation}
        currentRoute="AdminHome"
        desktopTitle="Admin Dashboard"
        desktopSubtitle={userInstitution}
      />
      <View style={webContainerStyle}>
        {isDesktop ? (
          // WEB GRID DASHBOARD (3-Column Layout matching Alumni Dashboard)
          <View style={{ flex: 1, padding: 24, flexDirection: 'row', gap: 24 }}>
            
            {/* 1. Left Column: Admin Profile Card */}
            <View style={{ flex: 3 }}>
              <View style={styles.adminSideCard}>
                <View style={styles.adminSideCardTopStrip} />
                <View style={{ padding: 20, alignItems: 'center' }}>
                  <TouchableOpacity onPress={() => navigation.navigate('AdminProfile')} activeOpacity={0.85} style={{ marginBottom: 12 }}>
                    <UserAvatar url={userAvatarUrl} name={userName} size={68} ring ringColor="#CAA025" />
                  </TouchableOpacity>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Text style={{ fontSize: 17, fontWeight: '800', color: theme.text }}>{userName}</Text>
                    <Ionicons name="checkmark-circle" size={16} color="#CAA025" />
                  </View>
                  <View style={styles.adminRoleBadge}>
                    <Text style={styles.adminRoleBadgeText}>{userRole.toUpperCase()} • {userDepartment}</Text>
                  </View>
                  <Text style={{ fontSize: 12.5, color: theme.textSecondary, textAlign: 'center', marginTop: 6 }}>{userInstitution}</Text>
                  
                  <View style={{ width: '100%', height: 1, backgroundColor: theme.border, marginVertical: 16 }} />
                  
                  <View style={{ width: '100%', gap: 12 }}>
                    <TouchableOpacity style={styles.sideQuickLink} onPress={() => navigation.navigate('AdminUsers')}>
                      <View style={styles.sideQuickIconPod}>
                        <Ionicons name="people-outline" size={16} color={isDarkMode ? '#CAA025' : '#0F2C59'} />
                      </View>
                      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13.5 }}>Alumni Approvals</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.sideQuickLink} onPress={() => navigation.navigate('AdminEvents')}>
                      <View style={styles.sideQuickIconPod}>
                        <Ionicons name="calendar-outline" size={16} color={isDarkMode ? '#CAA025' : '#0F2C59'} />
                      </View>
                      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13.5 }}>Campus Events</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.sideQuickLink} onPress={() => navigation.navigate('AdminJobs')}>
                      <View style={styles.sideQuickIconPod}>
                        <Ionicons name="briefcase-outline" size={16} color={isDarkMode ? '#CAA025' : '#0F2C59'} />
                      </View>
                      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13.5 }}>Career & Jobs</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.sideQuickLink} onPress={() => navigation.navigate('AdminProfile')}>
                      <View style={styles.sideQuickIconPod}>
                        <Ionicons name="person-circle-outline" size={16} color={isDarkMode ? '#CAA025' : '#0F2C59'} />
                      </View>
                      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13.5 }}>Admin Profile</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>

            {/* 2. Middle Column: Main Feed */}
            <View style={{ flex: 6 }}>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                {/* Search Bar matching Alumni Dashboard */}
                <View style={[styles.searchBar, { marginRight: 0, marginBottom: 14, height: 44 }]}>
                  <Ionicons name="search-outline" size={18} color="#64748B" style={{ marginRight: 8 }} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search posts, updates, or alumni..."
                    placeholderTextColor="#94A3B8"
                    value={searchText}
                    onChangeText={setSearchText}
                  />
                </View>

                {renderAdminHeroBanner()}

                {/* Create Post Widget */}
                <View style={styles.composerCard}>
                  <UserAvatar url={userAvatarUrl} name={userName} size={42} ring ringColor="#CAA025" />
                  <TouchableOpacity 
                    style={styles.composerInputTrigger}
                    onPress={() => openModal('post', null)}
                  >
                    <Text style={{ color: theme.textMuted, fontSize: 13.5, fontWeight: '500' }}>Share an institutional announcement or update...</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.composerMediaBtn} onPress={() => openModal('post', null)}>
                    <Ionicons name="image-outline" size={19} color={isDarkMode ? '#CAA025' : '#0F2C59'} />
                  </TouchableOpacity>
                </View>

                {filteredPosts.length > 0 ? (
                  filteredPosts.map(post => renderPostCard(post))
                ) : (
                  <View style={styles.emptyFeedCard}>
                    <Ionicons name="newspaper-outline" size={44} color="#CAA025" />
                    <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text, marginTop: 12 }}>No Posts Yet</Text>
                    <Text style={{ fontSize: 13, color: theme.textSecondary, textAlign: 'center', marginTop: 4 }}>Posts and announcements published by {userInstitution} will appear here.</Text>
                  </View>
                )}
              </ScrollView>
            </View>

            {/* 3. Right Column: Widgets */}
            <View style={{ flex: 3.5 }}>
              <View style={styles.widgetCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <Text style={{ fontSize: 15.5, fontWeight: '800', color: theme.text }}>Quick Governance</Text>
                  <Ionicons name="sparkles" size={16} color="#CAA025" />
                </View>
                <TouchableOpacity style={styles.govActionBtn} onPress={() => navigation.navigate('AdminPanel')}>
                  <Ionicons name="shield-checkmark-outline" size={18} color="#CAA025" style={{ marginRight: 10 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.text }}>Verification Queue</Text>
                    <Text style={{ fontSize: 11.5, color: theme.textSecondary }}>Review pending alumni registrations</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.govActionBtn, { marginTop: 10 }]} onPress={() => navigation.navigate('ResumeBook')}>
                  <Ionicons name="document-text-outline" size={18} color={isDarkMode ? '#60A5FA' : '#0F2C59'} style={{ marginRight: 10 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.text }}>Alumni Resume Book</Text>
                    <Text style={{ fontSize: 11.5, color: theme.textSecondary }}>Browse & share verified talent profiles</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : (
          // MOBILE LAYOUT matching Alumni Dashboard
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
              <View style={[styles.searchBar, { marginRight: 0, marginBottom: 12, height: 42 }]}>
                <Ionicons name="search-outline" size={18} color="#64748B" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search posts or updates..."
                  placeholderTextColor="#94A3B8"
                  value={searchText}
                  onChangeText={setSearchText}
                />
              </View>
              {renderAdminHeroBanner()}
            </View>

            {/* Mobile Create Post Widget */}
            <View style={[styles.composerCard, { marginHorizontal: 14, marginBottom: 12 }]}>
              <UserAvatar url={userAvatarUrl} name={userName} size={36} ring ringColor="#CAA025" />
              <TouchableOpacity 
                style={styles.composerInputTrigger}
                onPress={() => openModal('post', null)}
              >
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>Start an announcement or post...</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.composerMediaBtn}
                onPress={() => openModal('post', null)}
              >
                <Ionicons name="image-outline" size={18} color={isDarkMode ? '#CAA025' : '#0F2C59'} />
              </TouchableOpacity>
            </View>

            <View style={{ paddingHorizontal: 14 }}>
              {filteredPosts.length > 0 ? (
                filteredPosts.map(post => renderPostCard(post))
              ) : (
                <View style={styles.emptyFeedCard}>
                  <Ionicons name="newspaper-outline" size={40} color="#CAA025" />
                  <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text, marginTop: 10 }}>No Posts Yet</Text>
                  <Text style={{ fontSize: 12, color: theme.textSecondary, textAlign: 'center', marginTop: 4 }}>Posts from {userInstitution} will appear here.</Text>
                </View>
              )}
            </View>
            {suggestions.length > 0 && (
              <View style={styles.sectionContainer}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Suggestions for you</Text>
                  <TouchableOpacity><Text style={styles.seeAllText}>See all</Text></TouchableOpacity>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionsScroll}>
                  {suggestions.map((s) => (
                    <View key={s.id} style={styles.suggestionCard}>
                      <TouchableOpacity style={styles.suggestionRemove}><Ionicons name="close" size={14} color="#94A3B8" /></TouchableOpacity>
                      <View style={styles.suggestionAvatar}><Text style={styles.avatarText}>{s.avatar}</Text></View>
                      <Text style={styles.suggestionName} numberOfLines={1}>{s.name}</Text>
                      <Text style={styles.suggestSubText}>{s.subtitle}</Text>
                      <TouchableOpacity
                        style={[styles.suggestionFollowBtn, followedSuggestions[s.id] && styles.suggestionFollowBtnActive]}
                        onPress={() => toggleSuggestionFollow(s.id)}
                      >
                        <Text style={[styles.suggestionFollowText, followedSuggestions[s.id] && styles.suggestionFollowTextActive]}>
                          {followedSuggestions[s.id] ? 'Following' : 'Follow'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}
            {eventsAndJobs.length > 0 && (
              <View style={styles.sectionContainer}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Events & Opportunities</Text>
                  <TouchableOpacity><Text style={styles.seeAllText}>See all</Text></TouchableOpacity>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.eventsScroll}>
                  {eventsAndJobs.map((ev) => (
                    <View key={ev.id} style={[styles.eventRowCard, { width: contentWidth * 0.76 }]}>
                      <Image source={{ uri: ev.image }} style={styles.eventRowImage} />
                      <View style={styles.eventRowContent}>
                        <Text style={styles.eventRowTitle} numberOfLines={1}>{ev.title}</Text>
                        <Text style={styles.eventRowSub} numberOfLines={1}>{ev.subtitle}</Text>
                        <TouchableOpacity style={styles.eventRowBtn}><Text style={styles.eventRowBtnText}>{ev.btnText}</Text></TouchableOpacity>
                      </View>
                      <TouchableOpacity style={styles.eventRowClose}><Ionicons name="close" size={14} color="#94A3B8" /></TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}
            <View style={{ height: 30 }} />
          </ScrollView>
        )}
      </View>

      {/* ── Modals ────────────────────────────────────────────── */}
      {/* Comments Modal */}
      <Modal visible={activeModal === 'comments'} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={isWeb ? styles.webModalOverlay : styles.modalOverlay}>
          <View style={isWeb ? styles.webModalContainer : styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Comments</Text>
              <TouchableOpacity onPress={closeModal}><Ionicons name="close" size={24} color={theme.text} /></TouchableOpacity>
            </View>
            <FlatList
              data={mockComments}
              keyExtractor={item => item.id}
              renderItem={({item}) => (
                <View style={styles.commentRow}>
                  <Text style={styles.commentUser}>{item.user}</Text>
                  <Text style={styles.commentText}>{item.text}</Text>
                  <Text style={styles.commentTime}>{item.time}</Text>
                </View>
              )}
              contentContainerStyle={{ paddingHorizontal: 16 }}
            />
            <View style={styles.commentInputRow}>
              <TextInput style={styles.commentInput} placeholder="Add a comment..." placeholderTextColor={theme.textMuted} value={commentText} onChangeText={setCommentText} />
              <TouchableOpacity onPress={() => setCommentText('')}><Text style={styles.commentPostBtn}>Post</Text></TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Share Modal */}
      <Modal visible={activeModal === 'share'} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={isWeb ? styles.webModalOverlay : styles.modalOverlay}>
          <View style={isWeb ? styles.webModalContainer : styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Share to...</Text>
              <TouchableOpacity onPress={closeModal}><Ionicons name="close" size={24} color={theme.text} /></TouchableOpacity>
            </View>
            <View style={styles.shareGrid}>
              <TouchableOpacity style={styles.shareItem} onPress={() => handleShare(selectedPost)}>
                <View style={[styles.shareIconWrap, {backgroundColor:'#0F2C59'}]}><Ionicons name="people" size={24} color="#FFF"/></View>
                <Text style={styles.shareText}>Followers</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.shareItem} onPress={() => handleShare(selectedPost)}>
                <View style={[styles.shareIconWrap, {backgroundColor:'#25D366'}]}><Ionicons name="logo-whatsapp" size={24} color="#FFF"/></View>
                <Text style={styles.shareText}>WhatsApp</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.shareItem} onPress={() => handleShare(selectedPost)}>
                <View style={[styles.shareIconWrap, {backgroundColor:'#0077B5'}]}><Ionicons name="logo-linkedin" size={24} color="#FFF"/></View>
                <Text style={styles.shareText}>LinkedIn</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.shareItem} onPress={() => handleShare(selectedPost)}>
                <View style={[styles.shareIconWrap, {backgroundColor:'#1DA1F2'}]}><Ionicons name="logo-twitter" size={24} color="#FFF"/></View>
                <Text style={styles.shareText}>Twitter</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.shareItem} onPress={() => handleShare(selectedPost)}>
                <View style={[styles.shareIconWrap, {backgroundColor: theme.border}]}><Ionicons name="copy-outline" size={24} color={theme.text}/></View>
                <Text style={styles.shareText}>Copy Link</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Create Post Modal */}
      <Modal visible={activeModal === 'post'} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={isWeb ? styles.webModalOverlay : styles.modalOverlay}>
          <View style={[isWeb ? styles.webModalContainer : styles.bottomSheet, { maxHeight: '90%' }]}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Create Post</Text>
              <TouchableOpacity onPress={closeModal}><Ionicons name="close" size={24} color={theme.text} /></TouchableOpacity>
            </View>
            
            <ScrollView style={{ padding: 16 }} showsVerticalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#0F2C59', justifyContent: 'center', alignItems: 'center', marginRight: 12, borderWidth: 1.5, borderColor: '#CAA025' }}>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: '#FFFFFF' }}>{userInitials}</Text>
                </View>
                <View>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: theme.text }}>{userName}</Text>
                  <Text style={{ fontSize: 12, color: theme.textSecondary }}>{userRole} • {userInstitution}</Text>
                </View>
              </View>

              <TextInput
                style={{
                  minHeight: 120,
                  fontSize: 16,
                  color: theme.text,
                  textAlignVertical: 'top',
                  borderWidth: 1,
                  borderColor: theme.border,
                  borderRadius: 12,
                  padding: 12,
                  backgroundColor: theme.inputBackground,
                  marginBottom: 16
                }}
                placeholder={`What's on your mind, ${userName}?`}
                placeholderTextColor={theme.textMuted}
                multiline
                value={newPostContent}
                onChangeText={setNewPostContent}
                autoFocus
              />

              {newPostImage && (
                <View style={{ position: 'relative', marginBottom: 16, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: theme.border }}>
                  <Image source={{ uri: newPostImage }} style={{ width: '100%', height: 200, resizeMode: 'cover' }} />
                  <TouchableOpacity
                    style={{ position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 16, padding: 4 }}
                    onPress={() => setNewPostImage(null)}
                  >
                    <Ionicons name="close" size={20} color="#FFF" />
                  </TouchableOpacity>
                </View>
              )}

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: isDarkMode ? '#131D38' : '#F1F5F9', borderWidth: 1, borderColor: theme.border }}
                  onPress={handlePickImage}
                >
                  <Ionicons name="image-outline" size={20} color={isDarkMode ? '#CAA025' : '#0F2C59'} />
                  <Text style={{ color: theme.text, fontWeight: '600', fontSize: 14 }}>Add Photo</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    backgroundColor: '#0F2C59',
                    paddingHorizontal: 24,
                    paddingVertical: 10,
                    borderRadius: 24,
                    borderWidth: 1,
                    borderColor: 'rgba(202, 160, 37, 0.45)',
                    opacity: (!newPostContent.trim() && !newPostImage) || isPosting ? 0.6 : 1
                  }}
                  disabled={(!newPostContent.trim() && !newPostImage) || isPosting}
                  onPress={handleCreatePost}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>
                    {isPosting ? 'Publishing...' : 'Publish Post'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </SafeAreaView>
  );
};

const getStyles = (theme, isDarkMode) => StyleSheet.create({
  /* ── Container ──────────────────────────────────────── */
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  scrollContent: {
    paddingBottom: 28,
  },

  /* ── Executive Hero Banner (matches Alumni Dashboard) ── */
  heroBannerCard: {
    backgroundColor: '#0A192F',
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(202, 160, 37, 0.4)',
    shadowColor: '#0A192F',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  heroBannerGoldTopLine: {
    height: 4,
    backgroundColor: '#CAA025',
    width: '100%',
  },
  heroBannerBody: {
    padding: 20,
    backgroundColor: '#0F2C59',
  },
  heroBannerBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(202, 160, 37, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(202, 160, 37, 0.45)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
  },
  heroBannerBadgeText: {
    color: '#CAA025',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  heroInstitutionName: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  heroSpecialtyText: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
  },
  heroBannerActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  heroBannerPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#CAA025',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  heroBannerPrimaryBtnText: {
    color: '#0A192F',
    fontWeight: '800',
    fontSize: 12.5,
  },
  heroBannerSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(10, 25, 47, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(202, 160, 37, 0.45)',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
  },
  heroBannerSecondaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12.5,
  },

  /* ── Side Profile, Composer & Governance Cards ──────── */
  adminSideCard: {
    backgroundColor: theme.card,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.cardBorder || 'rgba(202, 160, 37, 0.25)',
    marginBottom: 20,
    shadowColor: '#0A192F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  adminSideCardTopStrip: {
    height: 4,
    backgroundColor: '#CAA025',
    width: '100%',
  },
  adminRoleBadge: {
    marginTop: 6,
    backgroundColor: isDarkMode ? 'rgba(202, 160, 37, 0.16)' : '#FAF5EB',
    borderWidth: 1,
    borderColor: 'rgba(202, 160, 37, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  adminRoleBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: isDarkMode ? '#FDE68A' : '#CAA025',
    letterSpacing: 0.5,
  },
  sideQuickLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  sideQuickIconPod: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: isDarkMode ? '#131D38' : '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  composerCard: {
    backgroundColor: theme.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.cardBorder || 'rgba(202, 160, 37, 0.25)',
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#0A192F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  composerInputTrigger: {
    flex: 1,
    backgroundColor: isDarkMode ? '#131D38' : '#F8FAFC',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: theme.border,
  },
  composerMediaBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: isDarkMode ? '#131D38' : '#EFF6FF',
    borderWidth: 1,
    borderColor: isDarkMode ? 'rgba(202, 160, 37, 0.3)' : '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyFeedCard: {
    backgroundColor: theme.card,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.cardBorder || 'rgba(202, 160, 37, 0.25)',
  },
  widgetCard: {
    backgroundColor: theme.card,
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: theme.cardBorder || 'rgba(202, 160, 37, 0.25)',
    shadowColor: '#0A192F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  govActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: isDarkMode ? '#131D38' : '#F8FAFC',
    borderWidth: 1,
    borderColor: theme.border,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isDarkMode ? 'rgba(202, 160, 37, 0.16)' : '#FAF5EB',
    borderWidth: 1,
    borderColor: 'rgba(202, 160, 37, 0.35)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  categoryBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: isDarkMode ? '#FDE68A' : '#CAA025',
    letterSpacing: 0.4,
  },

  /* ── Search Bar ─────────────────────────────────────── */
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.card,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 42,
    borderWidth: 1,
    borderColor: theme.cardBorder || theme.border,
    shadowColor: '#0A192F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: theme.text,
    paddingVertical: 0,
  },

  /* ── Post Card (matches Alumni Dashboard) ───────────── */
  postCard: {
    backgroundColor: theme.card,
    marginBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.cardBorder || 'rgba(202, 160, 37, 0.25)',
    overflow: 'hidden',
    shadowColor: '#0A192F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  postUserAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0F2C59',
    borderWidth: 1.5,
    borderColor: '#CAA025',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    shadowColor: '#0A192F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  postUserInfo: {
    flex: 1,
  },
  postUserName: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.text,
  },
  postUserRole: {
    fontSize: 12,
    color: theme.textSecondary,
    marginTop: 1,
  },
  followBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 6,
  },
  followBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.primary,
  },
  postImage: {
    backgroundColor: theme.border,
  },
  postActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  actionBtn: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  postFooter: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  likesText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.text,
  },
  postContent: {
    fontSize: 13.5,
    color: theme.text,
    lineHeight: 19,
    marginTop: 4,
  },
  commentBtn: {
    marginTop: 4,
  },
  viewCommentsText: {
    fontSize: 13,
    color: theme.textSecondary,
  },
  timeText: {
    fontSize: 11,
    color: theme.textMuted,
    marginTop: 6,
  },

  /* ── Section (Suggestions / Events) ─────────────────── */
  sectionContainer: {
    backgroundColor: theme.card,
    paddingVertical: 16,
    marginBottom: 8,
    borderTopWidth: 1,
    borderTopColor: theme.border,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.text,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.primary,
  },

  /* ── Suggestions ────────────────────────────────────── */
  suggestionsScroll: {
    paddingHorizontal: 16,
    gap: 12,
  },
  suggestionCard: {
    width: 110,
    backgroundColor: theme.card,
    borderRadius: 14,
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: theme.border,
    shadowColor: theme.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  suggestionAvatar: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: theme.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  suggestionAvatarText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  suggestionName: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.text,
    marginBottom: 10,
    textAlign: 'center',
  },
  suggestionFollowBtn: {
    backgroundColor: theme.primary,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 8,
  },
  suggestionFollowBtnActive: {
    backgroundColor: theme.border,
  },
  suggestionFollowText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  suggestionFollowTextActive: {
    color: theme.textSecondary,
  },

  /* ── Events & Jobs ──────────────────────────────────── */
  eventsScroll: {
    paddingHorizontal: 16,
    gap: 12,
  },
  eventRowCard: {
    flexDirection: 'row',
    height: 110,
    backgroundColor: theme.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 10,
    marginRight: 4,
    position: 'relative',
  },
  eventRowImage: {
    width: 90,
    height: 90,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  eventRowContent: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  eventRowTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: theme.text,
    paddingRight: 16,
  },
  eventRowSub: {
    fontSize: 11,
    color: theme.textSecondary,
  },
  eventRowBtn: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  eventRowBtnText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '700',
  },
  eventRowClose: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  suggestCloseBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  suggestSubText: {
    fontSize: 11,
    color: theme.textSecondary,
    marginBottom: 8,
  },

  /* ── Modals ──────────────────────────────────────────── */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: theme.card,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    height: '60%',
    paddingBottom: 20,
  },
  bottomSheetMini: {
    backgroundColor: theme.card,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 30,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.text,
  },
  commentRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.background,
  },
  commentUser: {
    fontWeight: '700',
    fontSize: 13,
    color: theme.text,
    marginRight: 8,
  },
  commentText: {
    flex: 1,
    fontSize: 13,
    color: theme.text,
  },
  commentTime: {
    fontSize: 11,
    color: theme.textMuted,
    marginLeft: 8,
  },
  commentInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  commentInput: {
    flex: 1,
    backgroundColor: theme.inputBackground,
    color: theme.text,
    borderRadius: 20,
    paddingHorizontal: 16,
    height: 40,
    fontSize: 14,
  },
  commentPostBtn: {
    color: theme.primary,
    fontWeight: '700',
    marginLeft: 12,
  },
  sheetActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  sheetActionText: {
    fontSize: 16,
    marginLeft: 12,
    color: theme.text,
  },
  shareGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 16,
  },
  shareUserAvatar: {
    alignItems: 'center',
    width: 60,
  },
  shareAvatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  shareAvatarText: {
    color: theme.text,
    fontWeight: '700',
    fontSize: 16,
  },
  shareUserName: {
    fontSize: 11,
    color: '#475569',
    textAlign: 'center',
  },
  systemShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    marginHorizontal: 16,
    marginTop: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
  },
  systemShareText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.text,
  },
  webModalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', alignItems: 'center' },
  webModalContainer: { width: 500, backgroundColor: theme.card, borderRadius: 16, paddingBottom: 16, maxHeight: '80%', overflow: 'hidden' },
});

export default AdminHomeScreen;
