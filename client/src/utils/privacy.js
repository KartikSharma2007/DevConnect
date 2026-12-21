/**
 * Privacy Utilities - Helper functions to check privacy permissions
 * Based on user's privacy settings from their profile
 */

// Profile visibility levels
export const PROFILE_VISIBILITY = {
  PUBLIC: 'public',
  CONNECTIONS_ONLY: 'connections_only',
  PRIVATE: 'private',
};

// Connection request permission levels
export const CONNECTION_REQUEST_PERMISSION = {
  ANYONE: 'anyone',
  CONNECTIONS_ONLY: 'connections_of_connections',
  NONE: 'none',
};

// Message permission levels
export const MESSAGE_PERMISSION = {
  ANYONE: 'anyone',
  CONNECTIONS_ONLY: 'connections_only',
};

// Project visibility levels
export const PROJECT_VISIBILITY = {
  PUBLIC: 'public',
  CONNECTIONS_ONLY: 'connections_only',
  PRIVATE: 'private',
};

/**
 * Check if a viewer can view a user's profile
 * @param {Object} profile - The profile being viewed
 * @param {Object} viewer - The current user (or null if not authenticated)
 * @param {boolean} isConnection - Whether the viewer is a connection of the profile owner
 * @returns {boolean}
 */
export const canViewProfile = (profile, viewer = null, isConnection = false) => {
  if (!profile) return false;

  // Owner can always view their own profile
  if (viewer && profile.user?.id === viewer.id) return true;

  const visibility = profile.profile_visibility || PROFILE_VISIBILITY.PUBLIC;

  switch (visibility) {
    case PROFILE_VISIBILITY.PUBLIC:
      return true;
    case PROFILE_VISIBILITY.CONNECTIONS_ONLY:
      return isConnection === true;
    case PROFILE_VISIBILITY.PRIVATE:
      return false;
    default:
      return true;
  }
};

/**
 * Check if a viewer can send a connection request
 * @param {Object} profile - The profile being viewed
 * @param {Object} viewer - The current user (or null if not authenticated)
 * @param {boolean} isConnection - Whether the viewer is already a connection
 * @returns {boolean}
 */
export const canSendConnectionRequest = (profile, viewer = null, isConnection = false) => {
  if (!profile || !viewer) return false;
  if (isConnection) return false; // Already connected

  const permission = profile.connection_request_permission || CONNECTION_REQUEST_PERMISSION.ANYONE;

  switch (permission) {
    case CONNECTION_REQUEST_PERMISSION.ANYONE:
      return true;
    case CONNECTION_REQUEST_PERMISSION.CONNECTIONS_ONLY:
      // This would require checking if they have mutual connections
      // For now, allow if they have at least one connection in common
      // This needs backend support to check properly
      return true; // Default to allowing, backend will enforce
    case CONNECTION_REQUEST_PERMISSION.NONE:
      return false;
    default:
      return true;
  }
};

/**
 * Check if a viewer can send a message
 * @param {Object} profile - The profile being viewed
 * @param {Object} viewer - The current user (or null if not authenticated)
 * @param {boolean} isConnection - Whether the viewer is a connection
 * @returns {boolean}
 */
export const canSendMessage = (profile, viewer = null, isConnection = false) => {
  if (!profile || !viewer) return false;
  if (profile.user?.id === viewer.id) return false; // Can't message yourself

  const permission = profile.message_permission || MESSAGE_PERMISSION.CONNECTIONS_ONLY;

  switch (permission) {
    case MESSAGE_PERMISSION.ANYONE:
      return true;
    case MESSAGE_PERMISSION.CONNECTIONS_ONLY:
      return isConnection === true;
    default:
      return isConnection === true;
  }
};

/**
 * Check if a viewer can view projects
 * @param {Object} profile - The profile being viewed
 * @param {Object} viewer - The current user (or null if not authenticated)
 * @param {boolean} isConnection - Whether the viewer is a connection
 * @returns {boolean}
 */
export const canViewProjects = (profile, viewer = null, isConnection = false) => {
  if (!profile) return false;

  // Owner can always view their own projects
  if (viewer && profile.user?.id === viewer.id) return true;

  const visibility = profile.project_visibility || PROJECT_VISIBILITY.PUBLIC;

  switch (visibility) {
    case PROJECT_VISIBILITY.PUBLIC:
      return true;
    case PROJECT_VISIBILITY.CONNECTIONS_ONLY:
      return isConnection === true;
    case PROJECT_VISIBILITY.PRIVATE:
      return false;
    default:
      return true;
  }
};

/**
 * Check if a specific public profile field should be visible
 * @param {Object} profile - The profile being viewed
 * @param {string} field - The field to check ('email', 'phone', 'age', 'gender')
 * @param {Object} viewer - The current user (or null if not authenticated)
 * @param {boolean} isConnection - Whether the viewer is a connection
 * @returns {boolean}
 */
export const canViewPublicField = (profile, field, viewer = null, isConnection = false) => {
  if (!profile) return false;

  // Owner can always view their own fields
  if (viewer && profile.user?.id === viewer.id) return true;

  // First check if profile is visible at all
  if (!canViewProfile(profile, viewer, isConnection)) return false;

  const fieldMap = {
    email: 'show_email_public',
    phone: 'show_phone_public',
    age: 'show_age_public',
    gender: 'show_gender_public',
  };

  const settingKey = fieldMap[field];
  if (!settingKey) return false;

  return profile[settingKey] === true;
};

/**
 * Check if search engines should index this profile
 * @param {Object} profile - The profile being viewed
 * @returns {boolean}
 */
export const shouldIndexProfile = (profile) => {
  if (!profile) return false;
  return profile.search_engine_visibility === true;
};

/**
 * Check if online status should be shown
 * @param {Object} profile - The profile being viewed
 * @returns {boolean}
 */
export const shouldShowOnlineStatus = (profile) => {
  if (!profile) return false;
  return profile.show_online_status === true;
};

/**
 * Get all privacy settings from a profile
 * @param {Object} profile - The profile
 * @returns {Object} Privacy settings object
 */
export const getPrivacySettings = (profile) => {
  if (!profile) return {};

  return {
    profile_visibility: profile.profile_visibility || PROFILE_VISIBILITY.PUBLIC,
    search_engine_visibility: profile.search_engine_visibility || false,
    show_online_status: profile.show_online_status || false,
    connection_request_permission: profile.connection_request_permission || CONNECTION_REQUEST_PERMISSION.ANYONE,
    message_permission: profile.message_permission || MESSAGE_PERMISSION.CONNECTIONS_ONLY,
    project_visibility: profile.project_visibility || PROJECT_VISIBILITY.PUBLIC,
    show_email_public: profile.show_email_public || false,
    show_phone_public: profile.show_phone_public || false,
    show_age_public: profile.show_age_public || false,
    show_gender_public: profile.show_gender_public || false,
  };
};