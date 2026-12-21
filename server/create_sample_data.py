#!/usr/bin/env python
"""
Enhanced sample data generator - Creates 300 realistic developer profiles.
Uses Faker for realistic names, locations, bios, and social data.
Run: python create_sample_data.py
"""
import os
import sys
import random
import django
from datetime import date, timedelta

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
django.setup()

from django.contrib.auth import get_user_model
from apps.profiles.models import Skill, Interest, UserSkill, UserInterest, Profile

User = get_user_model()

try:
    from faker import Faker
    FAKER_AVAILABLE = True
except ImportError:
    FAKER_AVAILABLE = False
    print("⚠️  Faker not installed. Run: pip install faker")
    print("   Using fallback curated data...")


# ============================================================
# REALISTIC DATA SOURCES (work without faker too)
# ============================================================

# Real first names (tech industry common)
FIRST_NAMES = [
    "Alex", "Jordan", "Taylor", "Casey", "Morgan", "Riley", "Avery", "Quinn",
    "Blake", "Cameron", "Drew", "Emery", "Finley", "Hayden", "Jesse", "Kendall",
    "Logan", "Marley", "Peyton", "Reese", "Rowan", "Sage", "Skyler", "Tatum",
    "Adrian", "Bailey", "Charlie", "Dakota", "Ellis", "Francis", "Greer", "Harper",
    "James", "Kai", "Lennon", "Marlowe", "Noel", "Oakley", "Phoenix", "Quincy",
    "River", "Sloan", "Teagan", "Uma", "Val", "Winter", "Xander", "Yael", "Zion",
    "Michael", "David", "Christopher", "Matthew", "Joshua", "Daniel", "Andrew",
    "James", "Joseph", "Ryan", "Brandon", "Nicholas", "Tyler", "Alexander",
    "John", "Kevin", "Brian", "Steven", "Eric", "Stephen", "Jonathan", "Timothy",
    "William", "Mark", "Jeffrey", "Adam", "Scott", "Paul", "Sean", "Jason",
    "Jennifer", "Lisa", "Sarah", "Karen", "Nancy", "Betty", "Margaret", "Sandra",
    "Ashley", "Kimberly", "Donna", "Emily", "Michelle", "Dorothy", "Carol", "Amanda",
    "Melissa", "Deborah", "Stephanie", "Rebecca", "Laura", "Sharon", "Cynthia",
    "Kathleen", "Anna", "Shirley", "Amy", "Angela", "Helen", "Catherine", "Debra",
    "Rachel", "Carolyn", "Janet", "Maria", "Heather", "Diane", "Ruth", "Julie",
]

LAST_NAMES = [
    "Chen", "Kim", "Patel", "Singh", "Garcia", "Martinez", "Rodriguez", "Lopez",
    "Gonzalez", "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin",
    "Lee", "Thompson", "White", "Harris", "Clark", "Lewis", "Robinson", "Walker",
    "Young", "Allen", "King", "Wright", "Scott", "Green", "Baker", "Adams",
    "Nelson", "Hill", "Ramirez", "Campbell", "Mitchell", "Roberts", "Carter", "Phillips",
    "Evans", "Turner", "Torres", "Parker", "Collins", "Edwards", "Stewart", "Flores",
    "Morris", "Nguyen", "Murphy", "Rivera", "Cook", "Rogers", "Morgan", "Peterson",
    "Cooper", "Reed", "Bailey", "Bell", "Gomez", "Kelly", "Howard", "Ward",
    "Cox", "Diaz", "Richardson", "Wood", "Watson", "Brooks", "Bennett", "Gray",
    "James", "Reyes", "Cruz", "Hughes", "Price", "Myers", "Long", "Foster",
    "Sanders", "Ross", "Morales", "Powell", "Sullivan", "Russell", "Ortiz", "Jenkins",
    "Gutierrez", "Perry", "Butler", "Barnes", "Fisher", "Henderson", "Coleman", "Simmons",
]

# Real tech cities with weights (more devs in major hubs)
TECH_CITIES = [
    ("San Francisco, CA", 15), ("New York, NY", 12), ("Seattle, WA", 10),
    ("Austin, TX", 8), ("Boston, MA", 7), ("Los Angeles, CA", 7),
    ("Denver, CO", 6), ("Chicago, IL", 6), ("Portland, OR", 5),
    ("Atlanta, GA", 5), ("Raleigh, NC", 4), ("San Diego, CA", 4),
    ("Minneapolis, MN", 3), ("Philadelphia, PA", 3), ("Phoenix, AZ", 3),
    ("Remote, USA", 10), ("London, UK", 5), ("Berlin, DE", 4),
    ("Toronto, CA", 4), ("Vancouver, CA", 3), ("Sydney, AU", 3),
    ("Amsterdam, NL", 2), ("Singapore, SG", 2), ("Tel Aviv, IL", 2),
    ("Bangalore, IN", 3), ("Tokyo, JP", 2), ("Melbourne, AU", 2),
]

# Role distribution (realistic for dev platform)
ROLES = [
    ("fullstack", 30), ("backend", 25), ("frontend", 20),
    ("uiux", 10), ("devops", 8), ("mobile", 5), ("ai", 2),
]

EXPERIENCE_LEVELS = [
    ("intermediate", 40), ("advanced", 30), ("expert", 20), ("beginner", 10),
]

AVAILABILITY_OPTIONS = [
    ("looking_for_teammates", 30), ("open_for_collaboration", 30),
    ("looking_for_projects", 25), ("not_available", 15),
]

# Skill categories with specific skills
SKILL_CATEGORIES = {
    "frontend": [
        "React", "TypeScript", "JavaScript", "Vue.js", "Next.js", "HTML", "CSS",
        "Tailwind CSS", "Svelte", "Astro", "Remix", "Angular", "Webpack", "Vite",
    ],
    "backend": [
        "Python", "Django", "FastAPI", "Node.js", "Express.js", "PostgreSQL", "Redis",
        "Docker", "AWS", "GraphQL", "REST APIs", "MySQL", "MongoDB", "Kubernetes",
        "Go", "Java", "Spring Boot", "C#", ".NET", "Ruby on Rails", "Elixir",
    ],
    "mobile": [
        "React Native", "Flutter", "Swift", "Kotlin", "iOS", "Android", "Expo",
        "SwiftUI", "Jetpack Compose", "Firebase", "Supabase",
    ],
    "devops": [
        "Docker", "Kubernetes", "AWS", "Terraform", "CI/CD", "GitHub Actions",
        "Linux", "Nginx", "Prometheus", "Grafana", "Helm", "ArgoCD", "Azure", "GCP",
    ],
    "ai": [
        "Machine Learning", "TensorFlow", "PyTorch", "Python", "Pandas", "NumPy",
        "Scikit-learn", "Hugging Face", "LangChain", "OpenAI API", "LLMs",
        "Computer Vision", "NLP", "Data Science", "Jupyter", "MLOps",
    ],
    "uiux": [
        "Figma", "UI Design", "UX Research", "Design Systems", "Prototyping",
        "User Testing", "Accessibility", "HTML", "CSS", "Framer", "Sketch",
        "Adobe XD", "Interaction Design", "Design Tokens",
    ],
    "database": [
        "PostgreSQL", "MySQL", "MongoDB", "Redis", "Elasticsearch", "DynamoDB",
        "Cassandra", "SQLite", "Prisma", "TypeORM", "Sequelize",
    ],
}

# Curated realistic bio templates by role
BIO_TEMPLATES = {
    "fullstack": [
        "Full-stack developer building scalable web apps with {tech1} and {tech2}. Passionate about clean architecture and developer experience.",
        "Building products end-to-end using {tech1} on the frontend and {tech2} on the backend. Love solving complex problems with simple solutions.",
        "{years} years shipping features across the stack. Currently focused on {tech1} and {tech2}. Open source contributor.",
        "Full-stack engineer who enjoys both the art of {tech1} and the science of {tech2}. Building tools developers love.",
    ],
    "backend": [
        "Backend engineer specializing in {tech1} and {tech2}. Building reliable, scalable systems that handle millions of requests.",
        "Designing APIs and data architectures with {tech1}. Deep interest in distributed systems and performance optimization.",
        "{years} years of backend development. Expert in {tech1}, {tech2}, and cloud infrastructure. Mentor and tech lead.",
        "Server-side specialist. Building robust services with {tech1} and {tech2}. Passionate about observability and clean code.",
    ],
    "frontend": [
        "Frontend developer crafting delightful UIs with {tech1} and {tech2}. Obsessed with performance, accessibility, and developer tooling.",
        "Building responsive, accessible interfaces using {tech1}. Strong believer in design systems and component-driven development.",
        "{years} years creating web experiences. Modern {tech1} expert with an eye for design and UX details.",
        "Frontend architect specializing in {tech1} and {tech2}. Turning complex requirements into intuitive interfaces.",
    ],
    "uiux": [
        "Product designer turning complex problems into intuitive experiences. {years} years designing for {tech1} and {tech2} platforms.",
        "UX designer and researcher. Creating design systems and conducting user research. Tools: {tech1}, {tech2}.",
        "Designing developer tools and B2B products. Focus on usability, accessibility, and design systems with {tech1}.",
        "End-to-end product designer. From research to high-fidelity prototypes in {tech1}. Design advocate.",
    ],
    "devops": [
        "DevOps engineer automating infrastructure with {tech1} and {tech2}. Building reliable CI/CD pipelines and cloud platforms.",
        "Platform engineer focused on developer productivity. Kubernetes, {tech1}, and {tech2} enthusiast. SRE practices.",
        "{years} years scaling infrastructure. Expert in {tech1}, {tech2}, and cloud-native architectures.",
        "Building internal developer platforms. {tech1} and {tech2} specialist. GitOps and observability advocate.",
    ],
    "mobile": [
        "Mobile developer building iOS and Android apps with {tech1} and {tech2}. Focus on performance and native feel.",
        "{years} years of mobile development. Cross-platform expert with {tech1}. App Store and Play Store published apps.",
        "Native mobile engineer. {tech1} for iOS, {tech2} for Android. Passionate about mobile architecture and UX.",
        "Building mobile products used by millions. {tech1} and {tech2} specialist. Offline-first and performance obsessed.",
    ],
    "ai": [
        "ML engineer building production ML systems. {tech1}, {tech2}, and MLOps. Research to production pipeline expert.",
        "Applied AI researcher. LLMs, {tech1}, and {tech2}. Building AI-powered products from prototype to scale.",
        "{years} years in ML. Computer vision and NLP with {tech1}. End-to-end ML pipeline automation.",
        "AI platform engineer. {tech1} and {tech2} for model serving and training. GenAI and LLM ops.",
    ],
}

# Interest categories
INTERESTS_LIST = [
    "Open Source", "Artificial Intelligence", "Gaming", "Music", "Reading", "Travel",
    "Sports", "Photography", "Cooking", "Fitness", "Hiking", "Cycling", "Coffee",
    "Side Projects", "Mentoring", "Public Speaking", "Blogging", "Podcasting",
    "Mechanical Keyboards", "Home Lab", "3D Printing", "Electronics", "Woodworking",
    "Gardening", "Yoga", "Meditation", "Chess", "Board Games", "Sci-Fi",
]


# ============================================================
# HELPER FUNCTIONS
# ============================================================

def weighted_choice(choices):
    """Pick from [(item, weight), ...]"""
    total = sum(w for _, w in choices)
    r = random.uniform(0, total)
    upto = 0
    for item, weight in choices:
        if upto + weight >= r:
            return item
        upto += weight
    return choices[-1][0]


def get_faker():
    """Get faker instance or None"""
    if FAKER_AVAILABLE:
        return Faker()
    return None


def generate_realistic_name(fake, index):
    """Generate a realistic name that doesn't look fake"""
    if fake:
        # Use faker but with some constraints for realism
        first = fake.first_name()
        last = fake.last_name()
        # Occasionally use common tech industry names
        if random.random() < 0.3:
            first = random.choice(FIRST_NAMES)
            last = random.choice(LAST_NAMES)
    else:
        first = random.choice(FIRST_NAMES)
        last = random.choice(LAST_NAMES)

    # Create deterministic username based on index for reproducibility
    base_username = f"{first.lower()}.{last.lower()}"
    username = f"{base_username}{index}"

    return first, last, username


def generate_realistic_email(first, last, username, fake):
    """Generate realistic email"""
    domains = ["gmail.com", "outlook.com", "yahoo.com", "proton.me", "hey.com",
               "icloud.com", "fastmail.com", "pm.me", "duck.com"]
    if fake and random.random() < 0.1:
        # Sometimes use custom domain
        domains += ["dev.io", "tech.dev", "code.xyz", "build.app", "hack.dev"]
    domain = random.choice(domains)
    return f"{username}@{domain}"


def generate_realistic_bio(role, skills, fake):
    """Generate a realistic bio based on role and skills"""
    templates = BIO_TEMPLATES.get(role, BIO_TEMPLATES["fullstack"])
    template = random.choice(templates)

    tech1 = skills[0] if skills else "modern tools"
    tech2 = skills[1] if len(skills) > 1 else "cloud platforms"
    years = random.randint(2, 15)

    bio = template.format(tech1=tech1, tech2=tech2, years=years)

    # Add personal touch occasionally
    if random.random() < 0.3:
        personal_touches = [
            f" When not coding, I enjoy {random.choice(INTERESTS_LIST).lower()}.",
            f" {random.choice(['Coffee', 'Tea', 'Matcha'])} enthusiast.",
            f" Previously at {fake.company() if fake else 'a tech startup'}.",
            f" Open to {random.choice(['mentoring', 'speaking', 'collaborating'])}.",
        ]
        bio += random.choice(personal_touches)

    return bio


def get_skills_for_role(role, all_skills, count_range=(3, 6)):
    """Get relevant skills for a role"""
    category_skills = SKILL_CATEGORIES.get(role, SKILL_CATEGORIES["frontend"])
    # Filter to only skills that exist in DB
    available = [s for s in category_skills if s in all_skills]
    if not available:
        available = list(all_skills)[:10]
    count = random.randint(*count_range)
    return random.sample(available, min(count, len(available)))


def get_proficiency_for_experience(exp_level):
    """Map experience to proficiency distribution"""
    if exp_level == "beginner":
        return weighted_choice([("beginner", 60), ("intermediate", 35), ("advanced", 5)])
    elif exp_level == "intermediate":
        return weighted_choice([("beginner", 10), ("intermediate", 50), ("advanced", 35), ("expert", 5)])
    elif exp_level == "advanced":
        return weighted_choice([("intermediate", 15), ("advanced", 50), ("expert", 35)])
    else:  # expert
        return weighted_choice([("advanced", 20), ("expert", 80)])


# ============================================================
# MAIN CREATION FUNCTION
# ============================================================

def create_sample_data():
    print("🚀 Creating 300 realistic developer profiles...")
    print("=" * 60)

    fake = get_faker()
    if fake:
        # Seed for reproducibility (same 300 users every run)
        fake.seed_instance(42)
        random.seed(42)
    else:
        random.seed(42)

    # -----------------------------------------------------------------
    # Create Skills
    # -----------------------------------------------------------------
    print("\n📦 Creating skills...")
    all_skill_names = set()
    for skills in SKILL_CATEGORIES.values():
        all_skill_names.update(skills)

    skills_created = 0
    for skill_name in sorted(all_skill_names):
        # Determine category
        category = "general"
        for cat, skills in SKILL_CATEGORIES.items():
            if skill_name in skills:
                category = cat
                break

        skill, created = Skill.objects.get_or_create(
            name=skill_name,
            defaults={'category': category}
        )
        if created:
            skills_created += 1
    print(f"   ✅ {skills_created} new skills created (total: {Skill.objects.count()})")

    # -----------------------------------------------------------------
    # Create Interests
    # -----------------------------------------------------------------
    print("\n🎯 Creating interests...")
    interests_created = 0
    for interest_name in INTERESTS_LIST:
        interest, created = Interest.objects.get_or_create(
            name=interest_name,
            defaults={'category': 'general'}
        )
        if created:
            interests_created += 1
    print(f"   ✅ {interests_created} new interests created (total: {Interest.objects.count()})")

    # Cache skill/interest objects for fast lookup
    skill_map = {s.name: s for s in Skill.objects.all()}
    interest_map = {i.name: i for i in Interest.objects.all()}

    # -----------------------------------------------------------------
    # Prepare city choices (weighted)
    # -----------------------------------------------------------------
    city_choices = []
    for city, weight in TECH_CITIES:
        city_choices.extend([city] * weight)

    # -----------------------------------------------------------------
    # Create 300 Users
    # -----------------------------------------------------------------
    print("\n👥 Creating 300 users with profiles...")
    users_created = 0
    profiles_created = 0
    skills_assigned = 0
    interests_assigned = 0

    # Pre-generate all data to avoid DB hits in loop
    all_skill_names_list = list(skill_map.keys())

    for i in range(300):
        # --- Generate user data ---
        first, last, username = generate_realistic_name(fake, i)
        email = generate_realistic_email(first, last, username, fake)

        # Weighted role and experience
        role = weighted_choice(ROLES)
        exp_level = weighted_choice(EXPERIENCE_LEVELS)
        availability = weighted_choice(AVAILABILITY_OPTIONS)
        location = random.choice(city_choices)

        # Relevant skills for role
        user_skills = get_skills_for_role(role, all_skill_names_list, (3, 7))
        user_interests = random.sample(INTERESTS_LIST, random.randint(2, 5))

        # --- Create User ---
        user, created = User.objects.get_or_create(
            username=username,
            defaults={
                'email': email,
                'first_name': first,
                'last_name': last,
                'is_active': True,
            }
        )

        if created:
            # Secure random password
            password = f"DevConnect2024!{random.randint(1000, 9999)}"
            user.set_password(password)
            user.save()
            users_created += 1

        # --- Create/Update Profile (even for existing users without profile) ---
        bio = generate_realistic_bio(role, user_skills, fake)

        # Generate realistic social URLs
        github = f"https://github.com/{username}"
        linkedin = f"https://linkedin.com/in/{username}"
        twitter = f"https://x.com/{username}" if random.random() < 0.4 else ""
        website = f"https://{username}.dev" if random.random() < 0.2 else ""

        profile, p_created = Profile.objects.get_or_create(
            user=user,
            defaults={
                'bio': bio,
                'location': location,
                'role': role,
                'experience_level': exp_level,
                'github_url': github,
                'linkedin_url': linkedin,
                'twitter_url': twitter,
                'website_url': website,
                'availability': availability,
            }
        )

        if p_created:
            profiles_created += 1
        else:
            # Update existing profile with new realistic data
            profile.bio = bio
            profile.location = location
            profile.role = role
            profile.experience_level = exp_level
            profile.github_url = github
            profile.linkedin_url = linkedin
            profile.twitter_url = twitter
            profile.website_url = website
            profile.availability = availability
            profile.save()

        # --- Assign Skills (always assign, even if profile existed) ---
        # Clear existing skills first for clean assignment
        UserSkill.objects.filter(profile=profile).delete()
        for skill_name in user_skills:
            skill = skill_map.get(skill_name)
            if skill:
                proficiency = get_proficiency_for_experience(exp_level)
                user_skill, s_created = UserSkill.objects.get_or_create(
                    profile=profile,
                    skill=skill,
                    defaults={'proficiency': proficiency}
                )
                if s_created:
                    skills_assigned += 1

        # --- Assign Interests (always assign, even if profile existed) ---
        # Clear existing interests first for clean assignment
        UserInterest.objects.filter(profile=profile).delete()
        for interest_name in user_interests:
            interest = interest_map.get(interest_name)
            if interest:
                user_interest, i_created = UserInterest.objects.get_or_create(
                    profile=profile,
                    interest=interest
                )
                if i_created:
                    interests_assigned += 1

        # Progress indicator
        if (i + 1) % 50 == 0:
            print(f"   📊 Progress: {i + 1}/300 users...")

    # -----------------------------------------------------------------
    # Summary
    # -----------------------------------------------------------------
    print("\n" + "=" * 60)
    print("✅ SAMPLE DATA CREATION COMPLETE")
    print("=" * 60)
    print(f"   Users created:      {users_created}")
    print(f"   Profiles created:   {profiles_created}")
    print(f"   Skills assigned:    {skills_assigned}")
    print(f"   Interests assigned: {interests_assigned}")
    print(f"   Total skills in DB: {Skill.objects.count()}")
    print(f"   Total interests:    {Interest.objects.count()}")
    print(f"   Total users in DB:  {User.objects.count()}")
    print("=" * 60)
    print("\n🔐 All users have password format: DevConnect2024!XXXX")
    print("   (where XXXX is a random 4-digit number)")
    print("\n💡 To login as any user:")
    print("   Username: <firstname>.<lastname>[N]")
    print("   Password: DevConnect2024!1234 (varies per user)")
    print("\n🎯 Role distribution:")
    for role, _ in ROLES:
        count = Profile.objects.filter(role=role).count()
        print(f"   {role:12} {count:3} users")
    print("=" * 60)


if __name__ == '__main__':
    create_sample_data()