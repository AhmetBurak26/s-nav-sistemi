const { useState } = React;

function LoginForm() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const data = await api.post('/auth/login/', { username, password });
            api.setToken(data.token);
            
            // Role'e göre yönlendir
            const role = data.user.role;
            if (role === 'admin') {
                window.location.href = '/dashboard/?role=admin';
            } else if (role === 'department_head') {
                window.location.href = '/dashboard/?role=department_head';
            } else if (role === 'instructor') {
                window.location.href = '/dashboard/?role=instructor';
            } else {
                window.location.href = '/dashboard/?role=student';
            }
        } catch (err) {
            setError(err.message || 'Giriş başarısız');
        } finally {
            setLoading(false);
        }
    };

    return React.createElement('div', { className: 'login-container' },
        React.createElement('div', { className: 'login-box' },
            React.createElement('h1', null, 'Üniversite Online Sınav Sistemi'),
            React.createElement('form', { onSubmit: handleSubmit },
                error && React.createElement('div', { className: 'error-message' }, error),
                React.createElement('div', { className: 'form-group' },
                    React.createElement('label', null, 'Kullanıcı Adı'),
                    React.createElement('input', {
                        type: 'text',
                        value: username,
                        onChange: (e) => setUsername(e.target.value),
                        required: true,
                        disabled: loading
                    })
                ),
                React.createElement('div', { className: 'form-group' },
                    React.createElement('label', null, 'Şifre'),
                    React.createElement('input', {
                        type: 'password',
                        value: password,
                        onChange: (e) => setPassword(e.target.value),
                        required: true,
                        disabled: loading
                    })
                ),
                React.createElement('button', {
                    type: 'submit',
                    disabled: loading,
                    className: 'btn btn-primary'
                }, loading ? 'Giriş yapılıyor...' : 'Giriş Yap')
            )
        )
    );
}

const root = ReactDOM.createRoot(document.getElementById('login-container'));
root.render(React.createElement(LoginForm));

