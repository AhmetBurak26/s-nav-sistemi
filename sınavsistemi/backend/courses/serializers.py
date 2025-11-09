from rest_framework import serializers
from .models import Department, Course, CourseAssignment, StudentEnrollment
from accounts.serializers import UserSerializer
from accounts.models import CustomUser


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ['id', 'name', 'code']


class CourseSerializer(serializers.ModelSerializer):
    departments = DepartmentSerializer(many=True, read_only=True)
    department_ids = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(), 
        source='departments', 
        many=True,
        write_only=True,
        required=False
    )
    
    class Meta:
        model = Course
        fields = ['id', 'name', 'code', 'credit', 'departments', 'department_ids', 'description']


class CourseAssignmentSerializer(serializers.ModelSerializer):
    instructor = UserSerializer(read_only=True)
    instructor_id = serializers.PrimaryKeyRelatedField(queryset=CustomUser.objects.filter(role='instructor'), source='instructor', write_only=True)
    course = CourseSerializer(read_only=True)
    course_id = serializers.PrimaryKeyRelatedField(queryset=Course.objects.all(), source='course', write_only=True)
    
    class Meta:
        model = CourseAssignment
        fields = ['id', 'instructor', 'instructor_id', 'course', 'course_id', 'semester']


class StudentEnrollmentSerializer(serializers.ModelSerializer):
    student = UserSerializer(read_only=True)
    student_id = serializers.PrimaryKeyRelatedField(queryset=CustomUser.objects.filter(role='student'), source='student', write_only=True)
    course = CourseSerializer(read_only=True)
    course_id = serializers.PrimaryKeyRelatedField(queryset=Course.objects.all(), source='course', write_only=True)
    
    class Meta:
        model = StudentEnrollment
        fields = ['id', 'student', 'student_id', 'course', 'course_id', 'semester', 'enrollment_date']

