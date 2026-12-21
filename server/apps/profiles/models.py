from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


def user_resume_upload_to(instance, filename):
    """Generate upload path for user resumes."""
    ext = filename.split('.')[-1].lower()
    return f'users/{instance.user.id}/resume.{ext}'


class Skill(models.Model):
    CATEGORY_CHOICES = [
        ('frontend', 'Frontend'),
        ('backend', 'Backend'),
        ('database', 'Database'),
        ('programming', 'Programming Language'),
        ('ai', 'AI/ML'),
        ('cloud', 'Cloud'),
        ('devops', 'DevOps'),
        ('other', 'Other'),
    ]

    name = models.CharField(max_length=100, unique=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, blank=True)

    def __str__(self):
        return self.name

    class Meta:
        ordering = ['name']


class Interest(models.Model):
    CATEGORY_CHOICES = [
        ('technology', 'Technology'),
        ('sports', 'Sports'),
        ('arts', 'Arts'),
        ('music', 'Music'),
        ('travel', 'Travel'),
        ('gaming', 'Gaming'),
        ('reading', 'Reading'),
        ('other', 'Other'),
    ]

    name = models.CharField(max_length=100, unique=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, blank=True)

    def __str__(self):
        return self.name

    class Meta:
        ordering = ['name']


class UserSkill(models.Model):
    PROFICIENCY_CHOICES = [
        ('beginner', 'Beginner'),
        ('intermediate', 'Intermediate'),
        ('advanced', 'Advanced'),
        ('expert', 'Expert'),
    ]

    profile = models.ForeignKey('Profile', on_delete=models.CASCADE, related_name='user_skills')
    skill = models.ForeignKey(Skill, on_delete=models.CASCADE)
    proficiency = models.CharField(max_length=20, choices=PROFICIENCY_CHOICES)

    class Meta:
        unique_together = ('profile', 'skill')

    def __str__(self):
        return f"{self.profile.user.username} - {self.skill.name} ({self.proficiency})"


class UserInterest(models.Model):
    profile = models.ForeignKey('Profile', on_delete=models.CASCADE, related_name='user_interests')
    interest = models.ForeignKey(Interest, on_delete=models.CASCADE)

    class Meta:
        unique_together = ('profile', 'interest')

    def __str__(self):
        return f"{self.profile.user.username} - {self.interest.name}"


class Profile(models.Model):
    ROLE_CHOICES = [
        ('frontend', 'Frontend Developer'),
        ('backend', 'Backend Developer'),
        ('fullstack', 'Full Stack Developer'),
        ('devops', 'DevOps Engineer'),
        ('ai', 'AI/ML Engineer'),
        ('mobile', 'Mobile Developer'),
        ('uiux', 'UI/UX Designer'),
        ('student', 'Student'),
        ('professional', 'Professional'),
        ('other', 'Other'),
    ]

    EXPERIENCE_LEVEL_CHOICES = [
        ('beginner', 'Beginner'),
        ('intermediate', 'Intermediate'),
        ('advanced', 'Advanced'),
        ('expert', 'Expert'),
    ]

    AVAILABILITY_CHOICES = [
        ('looking_for_teammates', 'Looking for Teammates'),
        ('looking_for_projects', 'Looking for Projects'),
        ('open_to_networking', 'Open to Networking'),
        ('looking_for_internship', 'Looking for Internship'),
        ('looking_for_job', 'Looking for Job'),
        ('open_source_contributor', 'Open Source Contributor'),
        ('freelance_collaboration', 'Freelance Collaboration'),
        ('not_looking', 'Not Currently Looking'),
    ]

    PROFILE_VISIBILITY_CHOICES = [
        ('public', 'Public'),
        ('connections_only', 'Connections only'),
        ('private', 'Private'),
    ]

    MESSAGE_PERMISSION_CHOICES = [
        ('anyone', 'Anyone'),
        ('connections_only', 'Connections only'),
    ]

    CONNECTION_REQUEST_CHOICES = [
        ('anyone', 'Anyone'),
        ('connections_only', 'Connections of connections'),
        ('none', 'No one'),
    ]

    PROJECT_VISIBILITY_CHOICES = [
        ('public', 'Public'),
        ('connections_only', 'Connections only'),
        ('private', 'Private'),
    ]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    avatar = models.ImageField(upload_to='avatars/', null=True, blank=True)
    resume = models.FileField(upload_to=user_resume_upload_to, null=True, blank=True, help_text="PDF resume/CV")
    headline = models.CharField(max_length=120, blank=True)
    bio = models.TextField(max_length=2000, blank=True)
    location = models.CharField(max_length=100, blank=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, blank=True)
    experience_level = models.CharField(max_length=20, choices=EXPERIENCE_LEVEL_CHOICES, blank=True)
    github_url = models.URLField(blank=True)
    linkedin_url = models.URLField(blank=True)
    portfolio_url = models.URLField(blank=True)
    website_url = models.URLField(blank=True)
    availability = models.CharField(max_length=30, choices=AVAILABILITY_CHOICES, blank=True)
    profile_completion = models.IntegerField(default=0)
    # Privacy settings
    profile_visibility = models.CharField(max_length=20, choices=PROFILE_VISIBILITY_CHOICES, default='public')
    message_permission = models.CharField(max_length=20, choices=MESSAGE_PERMISSION_CHOICES, default='connections_only')
    show_email_public = models.BooleanField(default=False)
    show_phone_public = models.BooleanField(default=False)
    show_age_public = models.BooleanField(default=False)
    show_gender_public = models.BooleanField(default=False)
    show_online_status = models.BooleanField(default=True)
    connection_request_permission = models.CharField(max_length=20, choices=CONNECTION_REQUEST_CHOICES, default='connections_only')
    project_visibility = models.CharField(max_length=20, choices=PROJECT_VISIBILITY_CHOICES, default='public')
    search_engine_visibility = models.BooleanField(default=True)
    skills = models.ManyToManyField(Skill, through='UserSkill', related_name='profiles')
    interests = models.ManyToManyField(Interest, through='UserInterest', related_name='profiles')

    def __str__(self):
        return f"{self.user.username}'s Profile"

    def save(self, *args, **kwargs):
        # Update profile completion percentage before saving
        self.update_profile_completion()
        super().save(*args, **kwargs)

    # Profile strength (LinkedIn-style). Each item is worth some points; total = 100.
    def completion_checklist(self):
        has_pk = bool(self.pk)
        avatar_done = bool(self.avatar and hasattr(self.avatar, 'url'))
        links_done = any([self.github_url, self.linkedin_url, self.portfolio_url, self.website_url])
        return [
            {'key': 'avatar', 'label': 'Add a profile photo', 'points': 10, 'done': avatar_done},
            {'key': 'headline', 'label': 'Write a headline', 'points': 10, 'done': bool(self.headline)},
            {'key': 'bio', 'label': 'Add an About summary', 'points': 10, 'done': bool(self.bio)},
            {'key': 'location', 'label': 'Add your location', 'points': 5, 'done': bool(self.location)},
            {'key': 'role', 'label': 'Choose your role', 'points': 5, 'done': bool(self.role)},
            {'key': 'availability', 'label': 'Set your availability', 'points': 5, 'done': bool(self.availability)},
            {'key': 'links', 'label': 'Add a GitHub, LinkedIn or portfolio link', 'points': 5, 'done': links_done},
            {'key': 'skills', 'label': 'Add at least 3 skills', 'points': 15,
             'done': has_pk and self.user_skills.count() >= 3},
            {'key': 'experience', 'label': 'Add your work experience', 'points': 15,
             'done': has_pk and self.experiences.exists()},
            {'key': 'education', 'label': 'Add your education', 'points': 10,
             'done': has_pk and self.education.exists()},
            {'key': 'projects', 'label': 'Showcase a project', 'points': 10,
             'done': has_pk and self.portfolio_projects.exists()},
        ]

    def update_profile_completion(self):
        self.profile_completion = sum(i['points'] for i in self.completion_checklist() if i['done'])


class Experience(models.Model):
    EMPLOYMENT_TYPE_CHOICES = [
        ('full_time', 'Full-time'),
        ('part_time', 'Part-time'),
        ('internship', 'Internship'),
        ('freelance', 'Freelance'),
        ('contract', 'Contract'),
        ('self_employed', 'Self-employed'),
        ('volunteer', 'Volunteer'),
    ]

    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='experiences')
    title = models.CharField(max_length=150)
    company = models.CharField(max_length=150)
    company_domain = models.CharField(max_length=120, blank=True, help_text='Company website domain, used to show its logo')
    employment_type = models.CharField(max_length=20, choices=EMPLOYMENT_TYPE_CHOICES, blank=True)
    location = models.CharField(max_length=120, blank=True)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    is_current = models.BooleanField(default=False)
    description = models.TextField(max_length=2000, blank=True)

    class Meta:
        ordering = ['-is_current', '-start_date', '-id']

    def __str__(self):
        return f"{self.title} at {self.company}"


class Education(models.Model):
    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='education')
    school = models.CharField(max_length=150)
    school_domain = models.CharField(max_length=120, blank=True, help_text='School website domain, used to show its logo')
    degree = models.CharField(max_length=150, blank=True)
    field_of_study = models.CharField(max_length=150, blank=True)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    grade = models.CharField(max_length=50, blank=True)
    description = models.TextField(max_length=1000, blank=True)

    class Meta:
        ordering = ['-start_date', '-id']
        verbose_name_plural = 'education'

    def __str__(self):
        return f"{self.degree or 'Studies'} at {self.school}"


def project_image_upload_to(instance, filename):
    """Generate upload path for project images."""
    ext = filename.split('.')[-1].lower()
    return f'users/{instance.profile.user.id}/projects/{instance.id}/{filename}'


class PortfolioProject(models.Model):
    """A project the developer wants to showcase on their profile."""
    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='portfolio_projects')
    title = models.CharField(max_length=150)
    description = models.TextField(max_length=2000, blank=True)
    technologies = models.JSONField(default=list, blank=True)
    project_url = models.URLField(blank=True)
    repo_url = models.URLField(blank=True)
    image = models.ImageField(upload_to=project_image_upload_to, null=True, blank=True)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ['-start_date', '-id']

    def __str__(self):
        return self.title


class Certification(models.Model):
    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='certifications')
    name = models.CharField(max_length=150)
    issuing_organization = models.CharField(max_length=150)
    issuer_domain = models.CharField(max_length=120, blank=True, help_text='Issuer website domain, used to show its logo')
    issue_date = models.DateField(null=True, blank=True)
    expiry_date = models.DateField(null=True, blank=True)
    credential_id = models.CharField(max_length=100, blank=True)
    credential_url = models.URLField(blank=True)

    class Meta:
        ordering = ['-issue_date', '-id']

    def __str__(self):
        return f"{self.name} - {self.issuing_organization}"


class BlockedUser(models.Model):
    """Users that this profile has blocked."""
    blocker = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='blocked_users')
    blocked = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='blocked_by')
    created_at = models.DateTimeField(auto_now_add=True)
    reason = models.TextField(blank=True)

    class Meta:
        unique_together = ('blocker', 'blocked')
        ordering = ['-created_at']
        constraints = [
            models.CheckConstraint(
                condition=~models.Q(blocker=models.F('blocked')),
                name='profiles_blockeduser_no_self_block',
            ),
        ]

    def __str__(self):
        return f"{self.blocker.user.username} blocked {self.blocked.user.username}"