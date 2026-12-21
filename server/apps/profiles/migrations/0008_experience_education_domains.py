from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('profiles', '0007_portfolioproject_image'),
    ]

    operations = [
        migrations.AddField(
            model_name='experience',
            name='company_domain',
            field=models.CharField(blank=True, help_text='Company website domain, used to show its logo', max_length=120),
        ),
        migrations.AddField(
            model_name='education',
            name='school_domain',
            field=models.CharField(blank=True, help_text='School website domain, used to show its logo', max_length=120),
        ),
    ]