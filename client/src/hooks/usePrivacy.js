import { useSelector } from 'react-redux';
import { useMemo } from 'react';
import {
  canViewProfile,
  canSendConnectionRequest,
  canSendMessage,
  canViewProjects,
  canViewPublicField,
  shouldIndexProfile,
  shouldShowOnlineStatus,
  getPrivacySettings,
} from '../utils/privacy';

/**
 * Hook to check privacy permissions for a given profile
 * @param {Object} profile - The profile to check permissions for
 * @param {boolean} isConnection - Whether the current user is a connection of the profile owner
 * @returns {Object} Privacy check functions and settings
 */
export const usePrivacy = (profile, isConnection = false) => {
  const { user } = useSelector((state) => state.auth);

  // Memoize the viewer to prevent unnecessary recalculations
  const viewer = useMemo(() => user, [user?.id]);

  const checks = useMemo(() => {
    if (!profile) {
      return {
        canView: false,
        canConnect: false,
        canMessage: false,
        canViewProjects: false,
        canViewEmail: false,
        canViewPhone: false,
        canViewAge: false,
        canViewGender: false,
        shouldIndex: false,
        shouldShowOnline: false,
        settings: {},
      };
    }

    return {
      canView: canViewProfile(profile, viewer, isConnection),
      canConnect: canSendConnectionRequest(profile, viewer, isConnection),
      canMessage: canSendMessage(profile, viewer, isConnection),
      canViewProjects: canViewProjects(profile, viewer, isConnection),
      canViewEmail: canViewPublicField(profile, 'email', viewer, isConnection),
      canViewPhone: canViewPublicField(profile, 'phone', viewer, isConnection),
      canViewAge: canViewPublicField(profile, 'age', viewer, isConnection),
      canViewGender: canViewPublicField(profile, 'gender', viewer, isConnection),
      shouldIndex: shouldIndexProfile(profile),
      shouldShowOnline: shouldShowOnlineStatus(profile),
      settings: getPrivacySettings(profile),
    };
  }, [profile, viewer, isConnection]);

  return checks;
};

/**
 * Hook for checking own profile privacy settings (for settings page)
 * @returns {Object} Current user's privacy settings
 */
export const useMyPrivacySettings = () => {
  const { profile } = useSelector((state) => state.profile);

  return useMemo(() => getPrivacySettings(profile), [profile]);
};

export default usePrivacy;