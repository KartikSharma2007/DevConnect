from django.test import TestCase
from django.contrib.auth import get_user_model
from .models import Project, ProjectMember, ProjectInvitation, ProjectJoinRequest
from apps.profiles.models import Skill

User = get_user_model()


class ProjectModelTest(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username='owner',
            email='owner@example.com',
            password='testpass123'
        )

    def test_project_creation(self):
        project = Project.objects.create(
            title='Test Project',
            short_description='A test project',
            full_description='This is a test project for unit testing.',
            owner=self.owner
        )
        self.assertEqual(project.title, 'Test Project')
        self.assertEqual(project.short_description, 'A test project')
        self.assertEqual(project.full_description, 'This is a test project for unit testing.')
        self.assertEqual(project.owner, self.owner)
        self.assertEqual(project.status, 'planning')  # default
        self.assertEqual(project.difficulty, 'beginner')  # default
        self.assertIsNotNone(project.created_at)
        self.assertIsNotNone(project.updated_at)

    def test_project_str_representation(self):
        project = Project.objects.create(
            title='Test Project',
            short_description='A test project',
            full_description='This is a test project for unit testing.',
            owner=self.owner
        )
        self.assertEqual(str(project), 'Test Project')

    def test_project_status_choices(self):
        project = Project.objects.create(
            title='Test Project',
            short_description='A test project',
            full_description='This is a test project for unit testing.',
            owner=self.owner
        )
        # Test default status
        self.assertEqual(project.status, 'planning')

        # Test all status choices
        for status_choice, _ in Project.STATUS_CHOICES:
            project.status = status_choice
            project.save()
            self.assertEqual(project.status, status_choice)

    def test_project_difficulty_choices(self):
        project = Project.objects.create(
            title='Test Project',
            short_description='A test project',
            full_description='This is a test project for unit testing.',
            owner=self.owner
        )
        # Test default difficulty
        self.assertEqual(project.difficulty, 'beginner')

        # Test all difficulty choices
        for difficulty_choice, _ in [
            ('beginner', 'Beginner'),
            ('intermediate', 'Intermediate'),
            ('advanced', 'Advanced'),
            ('expert', 'Expert'),
        ]:
            project.difficulty = difficulty_choice
            project.save()
            self.assertEqual(project.difficulty, difficulty_choice)

    def test_project_category_choices(self):
        project = Project.objects.create(
            title='Test Project',
            short_description='A test project',
            full_description='This is a test project for unit testing.',
            owner=self.owner
        )
        # Test default category (if any) - but note: category is required in the model
        # Actually, the model does not have a default for category, so we must set it.
        # Let's test by setting each choice.
        for category_choice, _ in Project.CATEGORY_CHOICES:
            project.category = category_choice
            project.save()
            self.assertEqual(project.category, category_choice)

    def test_project_technologies_many_to_many(self):
        project = Project.objects.create(
            title='Test Project',
            short_description='A test project',
            full_description='This is a test project for unit testing.',
            owner=self.owner
        )
        skill1 = Skill.objects.create(name='Python', category='backend')
        skill2 = Skill.objects.create(name='React', category='frontend')

        # Add technologies
        project.technologies.add(skill1, skill2)

        self.assertEqual(project.technologies.count(), 2)
        self.assertIn(skill1, project.technologies.all())
        self.assertIn(skill2, project.technologies.all())

    def test_project_required_skills_many_to_many(self):
        project = Project.objects.create(
            title='Test Project',
            short_description='A test project',
            full_description='This is a test project for unit testing.',
            owner=self.owner
        )
        skill1 = Skill.objects.create(name='Python', category='backend')
        skill2 = Skill.objects.create(name='React', category='frontend')

        # Add required skills
        project.required_skills.add(skill1, skill2)

        self.assertEqual(project.required_skills.count(), 2)
        self.assertIn(skill1, project.required_skills.all())
        self.assertIn(skill2, project.required_skills.all())


class ProjectMemberModelTest(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username='owner',
            email='owner@example.com',
            password='testpass123'
        )
        self.user = User.objects.create_user(
            username='user',
            email='user@example.com',
            password='testpass123'
        )
        self.project = Project.objects.create(
            title='Test Project',
            short_description='A test project',
            full_description='This is a test project for unit testing.',
            owner=self.owner
        )

    def test_project_member_creation(self):
        member = ProjectMember.objects.create(
            project=self.project,
            user=self.user,
            role='developer'
        )
        self.assertEqual(member.project, self.project)
        self.assertEqual(member.user, self.user)
        self.assertEqual(member.role, 'developer')
        self.assertIsNotNone(member.joined_at)

    def test_project_member_str_representation(self):
        member = ProjectMember.objects.create(
            project=self.project,
            user=self.user,
            role='developer'
        )
        expected_str = f"{self.user.username} in {self.project.title} as {member.role}"
        self.assertEqual(str(member), expected_str)

    def test_project_member_role_choices(self):
        member = ProjectMember.objects.create(
            project=self.project,
            user=self.user
        )
        # Test default role
        self.assertEqual(member.role, 'contributor')

        # Test all role choices
        for role_choice, _ in ProjectMember.ROLE_CHOICES:
            member.role = role_choice
            member.save()
            self.assertEqual(member.role, role_choice)

    def test_project_member_unique_together(self):
        ProjectMember.objects.create(
            project=self.project,
            user=self.user,
            role='developer'
        )
        # Trying to create another ProjectMember with same project and user should fail
        with self.assertRaises(Exception):
            ProjectMember.objects.create(
                project=self.project,
                user=self.user,
                role='admin'
            )


class ProjectInvitationModelTest(TestCase):
    def setUp(self):
        self.sender = User.objects.create_user(
            username='sender',
            email='sender@example.com',
            password='testpass123'
        )
        self.receiver = User.objects.create_user(
            username='receiver',
            email='receiver@example.com',
            password='testpass123'
        )
        self.project = Project.objects.create(
            title='Test Project',
            short_description='A test project',
            full_description='This is a test project for unit testing.',
            owner=self.sender
        )

    def test_project_invitation_creation(self):
        invitation = ProjectInvitation.objects.create(
            project=self.project,
            sender=self.sender,
            receiver=self.receiver,
            message='Join my project!'
        )
        self.assertEqual(invitation.project, self.project)
        self.assertEqual(invitation.sender, self.sender)
        self.assertEqual(invitation.receiver, self.receiver)
        self.assertEqual(invitation.message, 'Join my project!')
        self.assertEqual(invitation.status, 'pending')  # default
        self.assertIsNotNone(invitation.created_at)
        self.assertIsNotNone(invitation.updated_at)

    def test_project_invitation_str_representation(self):
        invitation = ProjectInvitation.objects.create(
            project=self.project,
            sender=self.sender,
            receiver=self.receiver,
            message='Join my project!'
        )
        expected_str = f"Invitation to {self.project.title} for {self.receiver.username}"
        self.assertEqual(str(invitation), expected_str)

    def test_project_invitation_status_choices(self):
        invitation = ProjectInvitation.objects.create(
            project=self.project,
            sender=self.sender,
            receiver=self.receiver
        )
        # Test default status
        self.assertEqual(invitation.status, 'pending')

        # Test all status choices
        for status_choice, _ in ProjectInvitation.STATUS_CHOICES:
            invitation.status = status_choice
            invitation.save()
            self.assertEqual(invitation.status, status_choice)

    def test_project_invitation_unique_together(self):
        ProjectInvitation.objects.create(
            project=self.project,
            sender=self.sender,
            receiver=self.receiver
        )
        # Trying to create another ProjectInvitation with same project, sender, and receiver should fail
        with self.assertRaises(Exception):
            ProjectInvitation.objects.create(
                project=self.project,
                sender=self.sender,
                receiver=self.receiver
            )


class ProjectJoinRequestModelTest(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='user',
            email='user@example.com',
            password='testpass123'
        )
        self.project = Project.objects.create(
            title='Test Project',
            short_description='A test project',
            full_description='This is a test project for unit testing.',
            owner=self.user  # Let the user be the owner for simplicity, but note: join requests are for others to join
        )
        # Actually, join requests are typically from non-owners. Let's create another user for the join request.
        self.requester = User.objects.create_user(
            username='requester',
            email='requester@example.com',
            password='testpass123'
        )

    def test_project_join_request_creation(self):
        join_request = ProjectJoinRequest.objects.create(
            project=self.project,
            user=self.requester,
            message='I want to join your project!'
        )
        self.assertEqual(join_request.project, self.project)
        self.assertEqual(join_request.user, self.requester)
        self.assertEqual(join_request.message, 'I want to join your project!')
        self.assertEqual(join_request.status, 'pending')  # default
        self.assertIsNotNone(join_request.created_at)
        self.assertIsNotNone(join_request.updated_at)

    def test_project_join_request_str_representation(self):
        join_request = ProjectJoinRequest.objects.create(
            project=self.project,
            user=self.requester,
            message='I want to join your project!'
        )
        expected_str = f"Join request for {self.project.title} by {self.requester.username}"
        self.assertEqual(str(join_request), expected_str)

    def test_project_join_request_status_choices(self):
        join_request = ProjectJoinRequest.objects.create(
            project=self.project,
            user=self.requester
        )
        # Test default status
        self.assertEqual(join_request.status, 'pending')

        # Test all status choices
        for status_choice, _ in ProjectJoinRequest.STATUS_CHOICES:
            join_request.status = status_choice
            join_request.save()
            self.assertEqual(join_request.status, status_choice)

    def test_project_join_request_unique_together(self):
        ProjectJoinRequest.objects.create(
            project=self.project,
            user=self.requester
        )
        # Trying to create another ProjectJoinRequest with same project and user should fail
        with self.assertRaises(Exception):
            ProjectJoinRequest.objects.create(
                project=self.project,
                user=self.requester
            )


class ProjectMethodsTest(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username='owner',
            email='owner@example.com',
            password='testpass123'
        )
        self.project = Project.objects.create(
            title='Test Project',
            short_description='A test project',
            full_description='This is a test project for unit testing.',
            owner=self.owner
        )

    def test_project_members_count(self):
        # Initially no members (owner is not automatically a member via ProjectMember, but note: in the application, the owner might be added as a member)
        # However, our model does not automatically create a ProjectMember for the owner.
        self.assertEqual(self.project.members.count(), 0)

        # Add a member
        user = User.objects.create_user(
            username='user',
            email='user@example.com',
            password='testpass123'
        )
        ProjectMember.objects.create(
            project=self.project,
            user=user,
            role='developer'
        )
        self.assertEqual(self.project.members.count(), 1)

    def test_project_invitations_count(self):
        self.assertEqual(self.project.invitations.count(), 0)

        user = User.objects.create_user(
            username='user',
            email='user@example.com',
            password='testpass123'
        )
        ProjectInvitation.objects.create(
            project=self.project,
            sender=self.owner,
            receiver=user
        )
        self.assertEqual(self.project.invitations.count(), 1)

    def test_project_join_requests_count(self):
        self.assertEqual(self.project.join_requests.count(), 0)

        user = User.objects.create_user(
            username='user',
            email='user@example.com',
            password='testpass123'
        )
        ProjectJoinRequest.objects.create(
            project=self.project,
            user=user
        )
        self.assertEqual(self.project.join_requests.count(), 1)


class ProjectMemberPrivacyTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username='private-owner', email='private-owner@example.com')
        self.member = User.objects.create_user(username='project-member', email='project-member@example.com')
        self.project = Project.objects.create(
            title='Private Project',
            short_description='A private project',
            category='web',
            owner=self.owner,
        )
        self.project.owner.profile.project_visibility = 'private'
        self.project.owner.profile.save(update_fields=['project_visibility'])
        ProjectMember.objects.create(project=self.project, user=self.member)

    def test_anonymous_non_member_cannot_list_private_project_members(self):
        from rest_framework.test import APIClient

        response = APIClient().get(f'/api/projects/{self.project.id}/members/')

        self.assertEqual(response.status_code, 404)

    def test_project_member_can_list_private_project_members(self):
        from rest_framework.test import APIClient

        client = APIClient()
        client.force_authenticate(user=self.member)

        response = client.get(f'/api/projects/{self.project.id}/members/')

        self.assertEqual(response.status_code, 200)

    def test_anonymous_visitor_can_list_public_project_members(self):
        from rest_framework.test import APIClient

        self.project.owner.profile.project_visibility = 'public'
        self.project.owner.profile.save(update_fields=['project_visibility'])

        response = APIClient().get(f'/api/projects/{self.project.id}/members/')

        self.assertEqual(response.status_code, 200)