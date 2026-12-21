from django.test import TestCase
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from .models import Skill, Interest, UserSkill, UserInterest, Profile
from .serializers import ProfileUpdateSerializer

User = get_user_model()


class SkillModelTest(TestCase):
    def test_skill_creation(self):
        skill = Skill.objects.create(
            name='Python',
            category='backend'
        )
        self.assertEqual(skill.name, 'Python')
        self.assertEqual(skill.category, 'backend')
        self.assertEqual(str(skill), 'Python')

    def test_skill_unique_name(self):
        Skill.objects.create(name='Python', category='backend')
        with self.assertRaises(Exception):
            Skill.objects.create(name='Python', category='frontend')


class InterestModelTest(TestCase):
    def test_interest_creation(self):
        interest = Interest.objects.create(
            name='Open Source',
            category='technology'
        )
        self.assertEqual(interest.name, 'Open Source')
        self.assertEqual(interest.category, 'technology')
        self.assertEqual(str(interest), 'Open Source')

    def test_interest_unique_name(self):
        Interest.objects.create(name='Open Source', category='technology')
        with self.assertRaises(Exception):
            Interest.objects.create(name='Open Source', category='music')


class ProfileModelTest(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpass123',
            full_name='Test User'
        )

    def test_profile_creation(self):
        profile = Profile.objects.get(user=self.user)
        self.assertEqual(profile.user, self.user)
        self.assertEqual(profile.bio, '')
        self.assertEqual(profile.location, '')
        self.assertEqual(profile.profile_completion, 0)

    def test_profile_str_representation(self):
        profile = Profile.objects.get(user=self.user)
        expected_str = f"{self.user.username}'s Profile"
        self.assertEqual(str(profile), expected_str)

    def test_profile_update_completion(self):
        profile = Profile.objects.get(user=self.user)
        # Initially empty profile should have 0% completion
        self.assertEqual(profile.profile_completion, 0)

        # Update some fields
        profile.bio = 'Test bio'
        profile.location = 'Test City'
        profile.role = 'frontend'
        profile.save()

        # Completion should increase
        self.assertGreater(profile.profile_completion, 0)


class ProfileResumeValidationTests(TestCase):
    def setUp(self):
        user = User.objects.create_user(username='resume-user', email='resume@example.com')
        self.profile = Profile.objects.get(user=user)

    def test_rejects_html_resume(self):
        uploaded = SimpleUploadedFile(
            'resume.html',
            b'<script>document.cookie</script>',
            content_type='text/html',
        )
        serializer = ProfileUpdateSerializer(
            self.profile,
            data={'resume': uploaded},
            partial=True,
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn('resume', serializer.errors)

    def test_rejects_html_content_renamed_as_pdf(self):
        uploaded = SimpleUploadedFile(
            'resume.pdf',
            b'<script>document.cookie</script>',
            content_type='application/pdf',
        )
        serializer = ProfileUpdateSerializer(
            self.profile,
            data={'resume': uploaded},
            partial=True,
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn('resume', serializer.errors)

    def test_accepts_a_pdf_signature(self):
        uploaded = SimpleUploadedFile(
            'resume.pdf',
            b'%PDF-1.7\nexample',
            content_type='application/pdf',
        )
        serializer = ProfileUpdateSerializer(
            self.profile,
            data={'resume': uploaded},
            partial=True,
        )

        self.assertTrue(serializer.is_valid(), serializer.errors)


class ProfilePrivacyEndpointTests(TestCase):
    def test_anonymous_visitor_can_view_public_profile(self):
        from rest_framework.test import APIClient

        user = User.objects.create_user(
            username='public-profile-user',
            email='public-profile@example.com',
        )

        response = APIClient().get(f'/api/users/{user.id}/profile/')

        self.assertEqual(response.status_code, 200)

    def test_anonymous_visitor_cannot_view_private_profile(self):
        from rest_framework.test import APIClient

        user = User.objects.create_user(
            username='private-profile-user',
            email='private-profile@example.com',
        )
        user.profile.profile_visibility = 'private'
        user.profile.save(update_fields=['profile_visibility'])

        response = APIClient().get(
            f'/api/users/{user.id}/profile/'
        )

        self.assertEqual(response.status_code, 404)


class UserSkillModelTest(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpass123'
        )
        self.profile = Profile.objects.get(user=self.user)
        self.skill = Skill.objects.create(
            name='Python',
            category='backend'
        )

    def test_user_skill_creation(self):
        user_skill = UserSkill.objects.create(
            profile=self.profile,
            skill=self.skill,
            proficiency='advanced'
        )
        self.assertEqual(user_skill.profile, self.profile)
        self.assertEqual(user_skill.skill, self.skill)
        self.assertEqual(user_skill.proficiency, 'advanced')
        self.assertEqual(
            str(user_skill),
            f"{self.user.username} - {self.skill.name} ({user_skill.proficiency})"
        )

    def test_user_skill_unique_together(self):
        UserSkill.objects.create(
            profile=self.profile,
            skill=self.skill,
            proficiency='advanced'
        )
        # Trying to create another UserSkill with same profile and skill should fail
        with self.assertRaises(Exception):
            UserSkill.objects.create(
                profile=self.profile,
                skill=self.skill,
                proficiency='beginner'
            )


class UserInterestModelTest(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpass123'
        )
        self.profile = Profile.objects.get(user=self.user)
        self.interest = Interest.objects.create(
            name='Open Source',
            category='technology'
        )

    def test_user_interest_creation(self):
        user_interest = UserInterest.objects.create(
            profile=self.profile,
            interest=self.interest
        )
        self.assertEqual(user_interest.profile, self.profile)
        self.assertEqual(user_interest.interest, self.interest)
        self.assertEqual(
            str(user_interest),
            f"{self.user.username} - {self.interest.name}"
        )

    def test_user_interest_unique_together(self):
        UserInterest.objects.create(
            profile=self.profile,
            interest=self.interest
        )
        # Trying to create another UserInterest with same profile and interest should fail
        with self.assertRaises(Exception):
            UserInterest.objects.create(
                profile=self.profile,
                interest=self.interest
            )


class ProfileMethodsTest(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpass123'
        )
        self.profile = Profile.objects.get(user=self.user)

    def test_profile_completion_with_fields(self):
        # Test completion with some fields filled
        self.profile.bio = 'Test bio'
        self.profile.location = 'Test City'
        self.profile.save()
        # Should have some completion percentage now
        self.assertGreater(self.profile.profile_completion, 0)
        # Should be less than 100% since not all fields are filled
        self.assertLess(self.profile.profile_completion, 100)

    def test_profile_skills_and_interests(self):
        skill = Skill.objects.create(name='Python', category='backend')
        interest = Interest.objects.create(name='Open Source', category='technology')

        # Add skill and interest to profile
        user_skill = UserSkill.objects.create(
            profile=self.profile,
            skill=skill,
            proficiency='advanced'
        )
        user_interest = UserInterest.objects.create(
            profile=self.profile,
            interest=interest
        )

        # Check that profile has the skill and interest
        self.assertIn(skill, self.profile.skills.all())
        self.assertIn(interest, self.profile.interests.all())
        self.assertEqual(self.profile.user_skills.count(), 1)
        self.assertEqual(self.profile.user_interests.count(), 1)